// ═══════════════════════════════════════════════════════════════
//  b2b_report.js — B2B Projektový reporting (dev/docs/NAVRH_B2B_REPORTING.md)
//
//  Klasický skript načítaný lenivo (repNacitaj v appke, ?v=APP_VERZIA),
//  beží v globálnom rozsahu appky — všetky mená majú predponu rep / REP_.
//  Nástroj je anonymný (D12): v kóde nie je názov programu, klienta,
//  dodávateľov ani oblastí; všetko konkrétne je v profile programu.
//
//  Vrstvy (§9.1): import → model → view → layout → zapisovače.
//  Výpočty sú čisté funkcie bez DOM a bez hodín počítača (§6).
// ═══════════════════════════════════════════════════════════════

// ── dátumy (§6.1): len civilné 'YYYY-MM-DD', aritmetika v UTC ───
const REP_DEN = 86400000;
function repDatum(s){
  if (s == null) return null;
  const t = String(s);
  if (t.length < 10 || t.charAt(4) !== "-" || t.charAt(7) !== "-") return null;
  const d = t.slice(0, 10);
  return isNaN(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))) ? null : d;
}
function repMs(s){ return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
function repDni(od, po){ return Math.round((repMs(po) - repMs(od)) / REP_DEN); }
function repPlusDni(s, n){ return new Date(repMs(s) + n * REP_DEN).toISOString().slice(0, 10); }
function repDM(s){ return s ? (+s.slice(8, 10)) + "." + (+s.slice(5, 7)) + "." : ""; }
function repDMR(s){ return s ? (+s.slice(8, 10)) + ". " + (+s.slice(5, 7)) + ". " + s.slice(0, 4) : ""; }
function repMax(a, b){ return !a ? b : !b ? a : (a > b ? a : b); }
function repMin(a, b){ return !a ? b : !b ? a : (a < b ? a : b); }

// Bez diakritiky a veľkých písmen — na porovnanie názvov (nález N17).
const REP_DIAKRITIKA = new RegExp("[" + String.fromCharCode(0x300) + "-" + String.fromCharCode(0x36f) + "]", "g");
function repNorm(s){ return String(s == null ? "" : s).normalize("NFD").replace(REP_DIAKRITIKA, "").toLowerCase().replace(/\s+/g, " ").trim(); }
// Kanonický kód záväzku: veľké písmená, bez medzier a bodiek; podčiarnik ostáva (N5).
function repKanonKod(s){ return String(s == null ? "" : s).toUpperCase().replace(/[\s.]/g, ""); }
function repTokeny(s){ return String(s == null ? "" : s).split(/[;,\n]/).map(x => x.trim()).filter(Boolean); }
function repKratky(nazov){
  let s = String(nazov || "");
  const i = s.indexOf(" - "); if (i > 0) s = s.slice(0, i);
  const j = s.indexOf("("); if (j > 0) s = s.slice(0, j);
  s = s.trim();
  return s.length > 24 ? s.slice(0, 23) + "…" : s;
}

// ── 1. Import plánu: MS Project XML (MSPDI), §4.1 ───────────────
// Vystrihne bloky <tag>…</tag> bez regexu: TimephasedData je 99 % súboru.
function repVystrihni(text, tag){
  const otv = "<" + tag + ">", zat = "</" + tag + ">", kusy = [];
  let i = 0, pocet = 0;
  for (;;) {
    const a = text.indexOf(otv, i);
    if (a < 0) { kusy.push(text.slice(i)); break; }
    const b = text.indexOf(zat, a);
    if (b < 0) { kusy.push(text.slice(i)); break; }
    kusy.push(text.slice(i, a)); i = b + zat.length; pocet++;
  }
  return { text: kusy.join(""), pocet };
}

function repPlanZXml(text, Parser){
  const P = Parser || (typeof DOMParser !== "undefined" ? DOMParser : null);
  if (!P) throw new Error("Prehliadač nevie čítať XML.");
  const zac = String(text).slice(0, 400).toLowerCase();
  if (zac.indexOf("<project") < 0 && zac.indexOf("<?xml") < 0) throw new Error("Súbor nie je MS Project XML. V MS Project ho uložte cez Súbor → Uložiť ako → XML.");
  const v = repVystrihni(String(text), "TimephasedData");
  const doc = new P().parseFromString(v.text, "application/xml");
  const err = doc.getElementsByTagName("parsererror");
  if (err && err.length) throw new Error("XML sa nedá prečítať: " + String(err[0].textContent || "").slice(0, 160));
  const root = doc.documentElement;
  if (!root || root.localName !== "Project") throw new Error("Súbor nie je MS Project XML (chýba koreň Project). V MS Project ho uložte cez Súbor → Uložiť ako → XML.");
  const deti = el => { const o = []; const n = el.childNodes || []; for (let i = 0; i < n.length; i++) if (n[i].nodeType === 1) o.push(n[i]); return o; };
  const dieta = (el, meno) => deti(el).find(c => c.localName === meno) || null;
  const hod = (el, meno) => { const c = dieta(el, meno); return c ? String(c.textContent) : null; };
  const cislo = (el, meno) => { const x = hod(el, meno); return x == null || x === "" ? null : +x; };

  const projekt = {
    nazov: hod(root, "Name") || "", title: hod(root, "Title") || "",
    lastSaved: repDatum(hod(root, "LastSaved")), statusDate: repDatum(hod(root, "StatusDate")),
    currentDate: repDatum(hod(root, "CurrentDate")), start: repDatum(hod(root, "StartDate")),
    finish: repDatum(hod(root, "FinishDate")), minutesPerDay: cislo(root, "MinutesPerDay") || 480 };

  const polia = [];
  const ea = dieta(root, "ExtendedAttributes");
  if (ea) for (const a of deti(ea)) if (a.localName === "ExtendedAttribute")
    polia.push({ fieldId: hod(a, "FieldID") || "", nazov: hod(a, "FieldName") || "", alias: hod(a, "Alias") || null, vyplnene: 0 });

  const ulohy = [];
  const tasks = dieta(root, "Tasks");
  for (const t of tasks ? deti(tasks) : []) {
    if (t.localName !== "Task" || hod(t, "IsNull") === "1") continue;
    const u = {
      uid: cislo(t, "UID"), id: cislo(t, "ID"), nazov: hod(t, "Name") || "",
      uroven: cislo(t, "OutlineLevel") || 0, outline: hod(t, "OutlineNumber") || "", wbs: hod(t, "WBS"),
      start: repDatum(hod(t, "Start")), finish: repDatum(hod(t, "Finish")),
      pct: Math.max(0, Math.min(100, cislo(t, "PercentComplete") || 0)),
      milnik: hod(t, "Milestone") === "1", suhrn: hod(t, "Summary") === "1",
      aktivna: hod(t, "Active") !== "0", kriticka: hod(t, "Critical") === "1",
      rezervaDni: null, baseline: null, polia: {}, predchodcovia: [] };
    const slack = cislo(t, "TotalSlack");
    if (slack != null) u.rezervaDni = Math.round(slack / 10 / projekt.minutesPerDay * 10) / 10;
    for (const c of deti(t)) {
      if (c.localName === "ExtendedAttribute") { const f = hod(c, "FieldID"), val = hod(c, "Value"); if (f && val != null && val !== "") u.polia[f] = val; }
      else if (c.localName === "PredecessorLink") u.predchodcovia.push({ uid: cislo(c, "PredecessorUID"), typ: cislo(c, "Type"), lag: cislo(c, "LinkLag") || 0 });
      else if (c.localName === "Baseline" && (hod(c, "Number") || "0") === "0") u.baseline = { start: repDatum(hod(c, "Start")), finish: repDatum(hod(c, "Finish")) };
    }
    if (u.uid == null) continue;
    ulohy.push(u);
  }
  for (const p of polia) p.vyplnene = ulohy.filter(u => u.polia[p.fieldId] != null).length;
  const pocetEl = meno => doc.getElementsByTagNameNS ? doc.getElementsByTagNameNS("*", meno).length : doc.getElementsByTagName(meno).length;
  const pocty = { ulohy: ulohy.length, milniky: ulohy.filter(u => u.milnik).length, suhrny: ulohy.filter(u => u.suhrn).length,
    zdroje: pocetEl("Resource"), priradenia: pocetEl("Assignment"), kalendare: pocetEl("Calendar"),
    timephased: v.pocet, velkostZnaky: String(text).length };
  return { verzia: 1, projekt, polia, ulohy, pocty };
}

// ── 1b. Import plánu: MS Project .mpp (MPP14 = Project 2010 a novší), NAVRH §25.3 ──
// Číta sa v prehliadači (kontajner CFB zo SheetJS); na server ide ten istý výťah ako
// z XML. Polohu poľa berie z mapy polí súboru (Props 131092), nie z pevných posunov —
// tie sa medzi verziami Projectu líšia. Číta len to, čo reporting používa: úlohy,
// termíny, % plnenia, míľnik, súhrn, WBS, vlastné textové polia, väzby a celkovú
// rezervu (R13); kritickosť sa dopočíta pravidlom MS Projectu (rezerva ≤ 0 a úloha
// nehotová — na ostrej dvojici .mpp/XML 1090/1090). Baseline úloh ostane prázdna.
// Výsledok musí prejsť bránou repMppBrana:
// pochybne prečítaný súbor sa nenahrá a človek dostane radu uložiť plán ako XML.
const REP_MPP_EPOCHA = "1983-12-31";
const REP_MPP_MAGIC = 0xFADFADBA;
// Identifikátory polí MS Project (dolné slovo 0x0B40xxxx) — rovnaké ako FieldID v XML.
const REP_MPP_POLE = { id: 23, uid: 86, nazov: 14, wbs: 16, pct: 32, start: 37, finish: 38, uroven: 249, milnik: 71, suhrn: 132 };
// Text1–Text10 nejdú v rade (Text6 = 66, Text7 = 67), Text11–Text30 = 317–336.
const REP_MPP_TEXT = [51, 54, 57, 60, 63, 66, 67, 68, 69, 70].concat(Array.from({ length: 20 }, (_, i) => 317 + i));
const REP_MPP_PROPS = { mapaUloh: 131092, titul: 37748744, minutDen: 37748765, aliasy: 71303169 };
// Celková rezerva (TotalSlack) v desatinách minúty ako v XML — pole 439 v prvom bloku
// pevných dát (ostrá dvojica: 1090/1090 aj všetkých 43 nenulových). Nepovinné pole.
const REP_MPP_REZERVA = 439;

function repMppCitac(u8){
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  return { u16: o => dv.getUint16(o, true), u32: o => dv.getUint32(o, true), i32: o => dv.getInt32(o, true) };
}
function repMppText(u8, od, dlzka){
  const kon = Math.min(u8.length, dlzka == null ? u8.length : od + dlzka);
  let s = "";
  for (let i = od; i + 1 < kon; i += 2) { const c = u8[i] | (u8[i + 1] << 8); if (!c) break; s += String.fromCharCode(c); }
  return s;
}
// Props14: hlavička 16 B (počet na +12), potom záznamy veľkosť · kľúč · ? · dáta (zarovnané na 2).
function repMppProps(u8){
  const m = new Map();
  if (!u8 || u8.length < 16) return m;
  const r = repMppCitac(u8), pocet = r.u16(12);
  let o = 16;
  while (m.size < pocet && o + 12 <= u8.length) {
    const vel = r.i32(o), kluc = r.i32(o + 4);
    o += 12;
    if (vel < 1 || o + vel > u8.length) break;
    m.set(kluc, u8.subarray(o, o + vel));
    o += vel + (vel % 2);
  }
  return m;
}
// Mapa polí úloh: záznamy po 28 B — maska bitu, posun v pevných dátach, umiestnenie
// (10 = pevné dáta, 4 = premenlivé, 18 = príznaky v meta položke), id poľa, veľkosť,
// index v meta. Pevné polia idú po blokoch; nižší posun = ďalší blok (Fixed2Data).
function repMppMapaPoli(u8){
  const r = repMppCitac(u8), pole = new Map();
  let blok = 0, posl = 0;
  for (let o = 0; o + 28 <= u8.length; o += 28) {
    const loc = u8[o + 8], off = r.u16(o + 4), cele = r.u32(o + 12);
    if (loc === 10) { if (off < posl) blok++; posl = off; }
    if ((cele >>> 16) !== 0x0B40) continue;
    const id = cele & 0xffff;
    if (!pole.has(id)) pole.set(id, { loc, off, blok, vel: r.u16(o + 22), maska: r.u32(o), idx: r.u32(o + 24) });
  }
  return pole;
}
// Dátum uloženia dáva volajúci (dátum súboru): SummaryInformation v .mpp MS Project
// pri uložení neaktualizuje — vzorka v ňom mala dátum o 2,5 mesiaca starší.
function repPlanZMpp(data, CFB, nazovSuboru, ulozene){
  if (!CFB || !CFB.read) throw new Error("Chýba knižnica na čítanie .mpp — skúste to znova, alebo plán uložte ako XML.");
  const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
  let cfb;
  try { cfb = CFB.read(u8, { type: "array" }); }
  catch (e) { throw new Error("Súbor nie je .mpp z MS Project — nedá sa otvoriť. V MS Project ho uložte cez Súbor → Uložiť ako → XML a nahrajte XML."); }
  const cesty = cfb.FullPaths || [];
  const najdi = kon => {
    const i = cesty.findIndex(p => p.endsWith(kon));
    const c = i < 0 ? null : cfb.FileIndex[i].content;
    return !c || !c.length ? null : c instanceof Uint8Array ? c : Uint8Array.from(c);
  };
  const ulozteXml = " V MS Project ho uložte cez Súbor → Uložiť ako → XML a nahrajte XML.";
  if (!cesty.some(p => p.indexOf("/   114/") >= 0)) {
    if (cesty.some(p => /\/ {3}1[0-9]{1,2}\//.test(p))) throw new Error("Súbor .mpp je zo staršej verzie MS Project (2007 alebo staršej) — ten formát appka nečíta." + ulozteXml);
    throw new Error("Súbor nie je plán MS Project (.mpp)." + ulozteXml);
  }
  const PP = repMppProps(najdi("/   114/Props"));
  const mapaB = PP.get(REP_MPP_PROPS.mapaUloh);
  if (!mapaB) throw new Error("Súbor .mpp sa nedá prečítať — je chránený heslom alebo poškodený." + ulozteXml);
  const pole = repMppMapaPoli(mapaB), P = REP_MPP_POLE;
  const F = k => {
    const f = pole.get(P[k]);
    const ok = f && (["milnik", "suhrn"].includes(k) ? f.loc === 18 && f.idx + 4 <= 47 : f.loc === 10 && f.blok === 0);
    if (!ok) throw new Error("Súbor .mpp má nečakané rozloženie (pole " + k + ")." + ulozteXml);
    return f;
  };
  const T = "/   114/TBkndTask/";
  const fm = najdi(T + "FixedMeta"), fd = najdi(T + "FixedData"), vmB = najdi(T + "VarMeta"), v2 = najdi(T + "Var2Data");
  if (!fm || !fd || !vmB || !v2) throw new Error("V súbore .mpp chýbajú úlohy." + ulozteXml);
  const rf = repMppCitac(fm), rv = repMppCitac(vmB), r2 = repMppCitac(v2), rd = repMppCitac(fd);
  if (rf.u32(0) !== REP_MPP_MAGIC || rv.u32(0) !== REP_MPP_MAGIC) throw new Error("Súbor .mpp sa nedá prečítať — je chránený heslom alebo poškodený." + ulozteXml);

  // Premenlivé dáta: (UID, pole) → posun v Var2Data, tam dĺžka a UTF-16.
  const varMap = new Map();
  for (let i = 0, o = 24, n = rv.u32(8); i < n && o + 12 <= vmB.length; i++, o += 12) {
    const uid = rv.i32(o); let m = varMap.get(uid);
    if (!m) varMap.set(uid, m = new Map());
    m.set(rv.u16(o + 8), rv.i32(o + 4));
  }
  const varText = (uid, kl) => {
    const m = varMap.get(uid), off = m ? m.get(kl) : null;
    if (off == null || off < 0 || off + 4 > v2.length) return null;
    const vel = r2.i32(off);
    return vel < 0 || off + 4 + vel > v2.length ? null : repMppText(v2, off + 4, vel);
  };

  // Pevné dáta: meta položka 47 B (posun na +4, príznaky), blok úlohy v FixedData.
  // Veľkosť bloku = vzdialenosť k najbližšiemu ďalšiemu posunu; krátke bloky nie sú úlohy.
  const KROK = 47, f = {};
  for (const k of ["id", "uid", "pct", "start", "finish", "uroven", "milnik", "suhrn"]) f[k] = F(k);
  const fr = pole.get(REP_MPP_REZERVA), fRez = fr && fr.loc === 10 && fr.blok === 0 && fr.vel === 4 ? fr : null;
  const potreba = Math.max(...["id", "uid", "pct", "start", "finish", "uroven"].map(k => f[k].off + (f[k].vel === 2 ? 2 : 4)));
  const n = Math.min(rf.u32(8), Math.floor((fm.length - 16) / KROK));
  const posuny = []; for (let i = 0; i < n; i++) posuny.push(rf.u32(16 + i * KROK + 4));
  const zor = [...new Set(posuny)].sort((a, b) => a - b), dlzka = new Map(zor.map((p, k) => [p, (k + 1 < zor.length ? zor[k + 1] : fd.length) - p]));
  const cislo = (b, x) => x.vel === 2 ? rd.u16(b + x.off) : rd.i32(b + x.off);
  const den = (b, x) => { const d = rd.u16(b + x.off + 2), t = rd.u16(b + x.off); return d === 65535 || (!d && !t) ? null : repPlusDni(REP_MPP_EPOCHA, d); };
  const ulohy = [], videne = new Set();
  let zlePct = 0;
  for (let i = 0; i < n; i++) {
    const b = posuny[i];
    if (dlzka.get(b) < potreba || b + potreba > fd.length) continue;
    const uid = rd.i32(b + f.uid.off);
    if (videne.has(uid) || !varMap.has(uid)) continue;   // prázdny riadok plánu nemá premenlivé dáta (v XML IsNull)
    videne.add(uid);
    const meta = fm.subarray(16 + i * KROK, 16 + (i + 1) * KROK), rm = repMppCitac(meta);
    const priznak = x => (rm.u32(x.idx) & x.maska) !== 0;
    const pct = cislo(b, f.pct); if (pct > 100) zlePct++;
    const u = { uid, id: cislo(b, f.id), nazov: varText(uid, P.nazov) || "", uroven: cislo(b, f.uroven), outline: "", wbs: varText(uid, P.wbs),
      start: den(b, f.start), finish: den(b, f.finish), pct: Math.max(0, Math.min(100, pct)), milnik: priznak(f.milnik), suhrn: priznak(f.suhrn),
      aktivna: true, kriticka: false, rezervaDni: null, baseline: null, polia: {}, predchodcovia: [] };
    if (fRez && fRez.off + 4 <= dlzka.get(b)) u._rez = rd.i32(b + fRez.off);
    for (const t of REP_MPP_TEXT) { const v = varText(uid, t); if (v) u.polia[String(0x0B400000 + t)] = v; }
    ulohy.push(u);
  }
  ulohy.sort((a, b) => a.id - b.id);
  // Číslo v osnove z úrovní (v .mpp sa neukladá); WBS bez vlastného kódu = osnova.
  const pocitadla = [];
  for (const u of ulohy) {
    const l = Math.max(0, u.uroven);
    if (l === 0) u.outline = "0";
    else { pocitadla.length = l; for (let k = 0; k < l; k++) pocitadla[k] = pocitadla[k] || 0; pocitadla[l - 1]++; u.outline = pocitadla.join("."); }
    if (u.wbs == null || u.wbs === "") u.wbs = u.outline;
  }
  // Väzby: TBkndCons, záznam 20 B — predchodca +4, nasledovník +8, typ +12, oneskorenie +14.
  // Platné sú len záznamy, na ktoré ukazuje meta položka; ostatné sú zmazané väzby.
  const consM = najdi("/   114/TBkndCons/FixedMeta"), cons = najdi("/   114/TBkndCons/FixedData");
  if (cons && consM && consM.length >= 16 && repMppCitac(consM).u32(0) === REP_MPP_MAGIC) {
    const rc = repMppCitac(cons), rcm = repMppCitac(consM), idx = new Map(ulohy.map(u => [u.uid, u])), vid = new Set();
    const nm = rcm.u32(8), krokC = nm ? Math.floor((consM.length - 16) / nm) : 0;
    for (let i = 0; i < nm && krokC >= 8; i++) {
      const o = rcm.u32(16 + i * krokC + 4);
      if (o + 20 > cons.length) continue;
      const a = rc.i32(o + 4), b = rc.i32(o + 8), u = idx.get(b);
      if (!u || a === b || !idx.has(a) || vid.has(a + ">" + b)) continue;
      vid.add(a + ">" + b);
      u.predchodcovia.push({ uid: a, typ: rc.u16(o + 12), lag: rc.i32(o + 14) });
    }
  }
  // Vlastné polia: aliasy z vlastností úloh (počet +8, dvojice id · posun od +4, UTF-16).
  const aliasy = new Map(), ab = repMppProps(najdi("/   114/TBkndTask/Props")).get(REP_MPP_PROPS.aliasy);
  if (ab && ab.length >= 12) {
    const r = repMppCitac(ab);
    for (let i = 0, k = r.u32(8); i < k && 20 + i * 8 <= ab.length; i++) { const off = 4 + r.u32(16 + i * 8); if (off < ab.length) aliasy.set(r.u32(12 + i * 8), repMppText(ab, off)); }
  }
  const polia = [];
  REP_MPP_TEXT.forEach((t, k) => {
    const id = 0x0B400000 + t, vyplnene = ulohy.filter(u => u.polia[String(id)] != null).length;
    if (vyplnene || aliasy.get(id)) polia.push({ fieldId: String(id), nazov: "Text" + (k + 1), alias: aliasy.get(id) || null, vyplnene });
  });
  const titul = PP.get(REP_MPP_PROPS.titul), md = PP.get(REP_MPP_PROPS.minutDen);
  const minDen = md && md.length >= 4 ? repMppCitac(md).i32(0) : 0;
  const u0 = ulohy.find(u => u.uid === 0);
  const projekt = { nazov: nazovSuboru || "", title: titul ? repMppText(titul, 0) : "",
    lastSaved: repDatum(ulozene), statusDate: null, currentDate: null,
    start: u0 ? u0.start : ulohy.reduce((m, u) => repMin(m, u.start), null), finish: u0 ? u0.finish : ulohy.reduce((m, u) => repMax(m, u.finish), null),
    minutesPerDay: minDen >= 60 && minDen <= 1440 ? minDen : 480 };
  // Rezerva → dni (ako z XML) a kritickosť. Hodnota mimo ±10 rokov je zle prečítané pole:
  // pri viac než 2 % takých sa rezerva nepoužije vôbec (kritická cesta sa neukáže, Kontrola dát
  // to povie) — import plánu tým nepadá, rezerva je nepovinná.
  const rozsah = 3650 * projekt.minutesPerDay * 10, sR = ulohy.filter(u => u._rez != null);
  const rezOk = sR.length > 0 && sR.filter(u => Math.abs(u._rez) > rozsah).length <= sR.length * 0.02;
  if (sR.length && !rezOk) projekt.rezervaNespolahliva = true;
  for (const u of ulohy) {
    if (rezOk && u._rez != null && Math.abs(u._rez) <= rozsah) {
      u.rezervaDni = Math.round(u._rez / 10 / projekt.minutesPerDay * 10) / 10;
      u.kriticka = u._rez <= 0 && u.pct < 100;
    }
    delete u._rez;
  }
  const pocetUid = c => { const b = najdi(c); if (!b || b.length < 24) return 0; const r = repMppCitac(b), s = new Set(); for (let i = 0, o = 24; i < r.u32(8) && o + 12 <= b.length; i++, o += 12) s.add(r.i32(o)); return s.size; };
  const pocty = { ulohy: ulohy.length, milniky: ulohy.filter(u => u.milnik).length, suhrny: ulohy.filter(u => u.suhrn).length,
    zdroje: pocetUid("/   114/TBkndRsc/VarMeta"), priradenia: pocetUid("/   114/TBkndAssn/VarMeta"), kalendare: pocetUid("/   114/TBkndCal/VarMeta"),
    timephased: 0, velkostZnaky: u8.length };
  const plan = { verzia: 1, zdroj: "mpp", projekt, polia, ulohy, pocty };
  const chyby = repMppBrana(plan, zlePct);
  if (chyby.length) throw new Error("Súbor .mpp sa nepodarilo spoľahlivo prečítať (" + chyby.join("; ") + ")." + ulozteXml);
  return plan;
}
// Brána vierohodnosti: čo nesedí so štruktúrou plánu, sa nenahrá — radšej XML než
// tichý omyl v roadmape. Prahy pripúšťajú jednotlivé zvláštnosti, nie rozsypaný súbor.
function repMppBrana(plan, zlePct){
  const U = plan.ulohy, ch = [];
  if (U.length < 2) return ["plán bez úloh"];
  if (new Set(U.map(u => u.id)).size !== U.length) ch.push("opakované ID úloh");
  if (U.some(u => !(u.uroven >= 0 && u.uroven <= 60))) ch.push("úroveň osnovy mimo rozsahu");
  let skok = 0; for (let i = 1; i < U.length; i++) if (U[i].uroven > U[i - 1].uroven + 1) skok++;
  if (skok) ch.push(skok + "× skok v osnove");
  const rok = d => +String(d).slice(0, 4);
  const zleD = U.filter(u => [u.start, u.finish].some(d => d && (rok(d) < 1990 || rok(d) > 2100)) || (u.start && u.finish && u.start > u.finish)).length;
  if (zleD > U.length * 0.02) ch.push(zleD + " úloh s nezmyselným termínom");
  const bezMena = U.filter(u => !u.nazov).length;
  if (bezMena > U.length * 0.1) ch.push(bezMena + " úloh bez názvu");
  if (zlePct) ch.push(zlePct + " úloh s plnením nad 100 %");
  const S = repStrom(plan);
  const sumNesedi = U.filter(u => u.uroven > 0 && u.suhrn !== (S.deti.get(u.uid).length > 0)).length;
  if (sumNesedi > U.length * 0.02) ch.push(sumNesedi + " súhrnných úloh nesedí s osnovou");
  return ch;
}

// Protokol importu: len počty a kódy, bez obsahu (ide do DB nešifrovaný, §4.1).
function repPlanProtokol(plan, predosly){
  const p = { ulohy: plan.pocty.ulohy, milniky: plan.pocty.milniky, suhrny: plan.pocty.suhrny,
    zdroje: plan.pocty.zdroje, priradenia: plan.pocty.priradenia, timephased: plan.pocty.timephased,
    maxUroven: plan.ulohy.reduce((m, u) => Math.max(m, u.uroven), 0),
    polia: plan.polia.filter(f => f.vyplnene > 0).map(f => ({ fieldId: f.fieldId, nazov: f.nazov, alias: f.alias, vyplnene: f.vyplnene })),
    bezDatumu: plan.ulohy.filter(u => !u.start || !u.finish).length,
    duplicitneNazvy: 0, odobrate: 0, pridane: 0, premenovane: 0,
    od: plan.ulohy.reduce((m, u) => (u.start && (!m || String(u.start).slice(0, 10) < m) ? String(u.start).slice(0, 10) : m), null),
    do: plan.ulohy.reduce((m, u) => (u.finish && (!m || String(u.finish).slice(0, 10) > m) ? String(u.finish).slice(0, 10) : m), null) };
  const cnt = {};
  for (const u of plan.ulohy) cnt[u.nazov] = (cnt[u.nazov] || 0) + 1;
  p.duplicitneNazvy = Object.values(cnt).filter(n => n > 1).length;
  if (predosly) {
    const a = new Map(predosly.ulohy.map(u => [u.uid, u])), b = new Map(plan.ulohy.map(u => [u.uid, u]));
    for (const [uid, u] of a) { if (!b.has(uid)) p.odobrate++; else if (b.get(uid).nazov !== u.nazov) p.premenovane++; }
    for (const uid of b.keys()) if (!a.has(uid)) p.pridane++;
  }
  return p;
}

// ── 2. Strom úloh (bez zápisu do vstupných objektov — N: extract mutoval) ──
function repStrom(plan){
  const index = new Map(), rodic = new Map(), deti = new Map(), poradie = new Map();
  const zasobnik = [];
  plan.ulohy.forEach((u, i) => {
    index.set(u.uid, u); poradie.set(u.uid, i); deti.set(u.uid, []);
    while (zasobnik.length && zasobnik[zasobnik.length - 1].uroven >= u.uroven) zasobnik.pop();
    const r = zasobnik.length ? zasobnik[zasobnik.length - 1] : null;
    rodic.set(u.uid, r ? r.uid : null);
    if (r) deti.get(r.uid).push(u.uid);
    zasobnik.push(u);
  });
  const potomkovia = uid => {
    const o = [], z = [...(deti.get(uid) || [])];
    while (z.length) { const x = z.shift(); o.push(index.get(x)); z.unshift(...(deti.get(x) || [])); }
    return o;
  };
  return { index, rodic, deti, poradie, potomkovia };
}

// ── 3. Návrh profilu z plánu (§5) — človek ho potvrdí ───────────
const REP_FAZY_VZORY = [
  { kluc: "FT",   legenda: "FT (funkčné testy)", znacka: "kruh",        slova: ["funkcn", "functional"] },
  { kluc: "E2E",  legenda: "E2E pripravené",     znacka: "stvorec",     slova: ["e2e", "end-to-end"] },
  { kluc: "PROD", legenda: "PROD nasadenie",     znacka: "kosostvorec", slova: ["produkc", " prod", "go-live", "golive"] } ];
// Tvary značiek fáz, ktoré vie nakresliť SVG, PPTX aj PDF — fáz je preto najviac toľko.
const REP_FAZY_ZNACKY = ["kruh", "stvorec", "kosostvorec"];
// Reprezentant fázy (§6.2): prvé fázy najskorší nehotový termín, posledná najneskorší.
function repFazyReprezentant(fazy){
  fazy.forEach((f, i) => { f.reprezentant = i === fazy.length - 1 ? "najneskorsi" : "najskorsi"; });
  return fazy;
}

function repKmenMilnika(nazov){
  const s = String(nazov || "");
  const i = s.indexOf(": ");
  return (i > 0 && i < 20 ? s.slice(i + 2) : s).trim();
}

function repProfilNavrh(plan){
  const strom = repStrom(plan);
  // úroveň oblastí: najplytšia s ≥ 4 súhrnmi, inak tá s najviac súhrnmi
  const suhrnyNaUrovni = {};
  for (const u of plan.ulohy) if (u.suhrn && u.uroven >= 1) suhrnyNaUrovni[u.uroven] = (suhrnyNaUrovni[u.uroven] || 0) + 1;
  const urovne = Object.keys(suhrnyNaUrovni).map(Number).sort((a, b) => a - b);
  let uroven = urovne.find(l => suhrnyNaUrovni[l] >= 4);
  if (uroven == null) uroven = urovne.sort((a, b) => suhrnyNaUrovni[b] - suhrnyNaUrovni[a])[0] || 1;

  // skupiny = rodičia oblastí (nie regex nad názvami)
  const skupiny = [], oblasti = [];
  const skupinaPre = new Map();
  for (const u of plan.ulohy) {
    if (!(u.suhrn && u.uroven === uroven)) continue;
    let r = strom.rodic.get(u.uid), rod = r != null ? strom.index.get(r) : null;
    const kluc = rod && rod.uroven >= 1 ? "g" + rod.uid : "g0";
    if (!skupinaPre.has(kluc)) { skupinaPre.set(kluc, true); skupiny.push({ kluc, nazov: rod && rod.uroven >= 1 ? rod.nazov : "Program" }); }
    oblasti.push({ kluc: "o" + u.uid, nazov: u.nazov, kratky: repKratky(u.nazov), skupina: kluc, uids: [u.uid], aliasy: [repKratky(u.nazov)], zobrazit: true });
  }

  // fázy z inventára míľnikov
  const kmene = new Map();
  for (const u of plan.ulohy) {
    if (!u.milnik) continue;
    const k = repKmenMilnika(u.nazov), n = repNorm(k);
    if (!kmene.has(n)) kmene.set(n, { text: k, pocet: 0, datumy: [] });
    const z = kmene.get(n); z.pocet++; if (u.finish) z.datumy.push(u.finish);
  }
  const fazy = [];
  for (const vz of REP_FAZY_VZORY) {
    const kand = [...kmene.entries()].filter(([n]) => vz.slova.some(s => (" " + n).indexOf(s) >= 0)).sort((a, b) => b[1].pocet - a[1].pocet);
    if (kand.length && kand[0][1].pocet >= 2) fazy.push({ kluc: vz.kluc, legenda: vz.legenda, znacka: vz.znacka, pravidlo: { obsahuje: [kand[0][1].text], lenMilniky: false } });
  }
  if (fazy.length < 2) {
    // neznáma rodina: tri najčastejšie kmene zoradené podľa priemerného dátumu
    fazy.length = 0;
    const top = [...kmene.values()].filter(z => z.pocet >= 2).sort((a, b) => b.pocet - a.pocet).slice(0, 3);
    const priem = z => z.datumy.length ? z.datumy.reduce((s, d) => s + repMs(d), 0) / z.datumy.length : 0;
    top.sort((a, b) => priem(a) - priem(b)).forEach((z, i) => fazy.push({ kluc: "F" + (i + 1), legenda: z.text, znacka: REP_FAZY_ZNACKY[i], pravidlo: { obsahuje: [z.text], lenMilniky: false } }));
  }
  // Plán bez opakovaných míľnikov (aj bez jediného) dá prázdny zoznam — profil je platný aj tak,
  // fázy človek pridá v profile (repProfilFazaPridaj).
  repFazyReprezentant(fazy);

  // vlastné polia podľa obsahu (alias je zriedkavý)
  const polia = repPoliaNavrh(plan);

  const prvaSkupina = skupiny[0] ? skupiny[0].kluc : null;
  const karty = oblasti.filter(o => o.skupina === prvaSkupina).slice(0, 5).map(o => ({ oblast: o.kluc, popis: o.kratky, prierez: !!polia.stitokOblasti }));
  const kpi = [{ typ: "postupProgramu", popis: "Postup programu" }];
  for (const s of skupiny.slice(0, 3)) kpi.push({ typ: "postupSkupiny", skupina: s.kluc, popis: s.nazov });
  kpi.push({ typ: "oneskoreneOblasti", popis: "Oneskorené oblasti" });
  kpi.push({ typ: "dniDoKonca", popis: "Dní do konca" });

  return {
    schema: 1, nazov: plan.projekt.title || plan.projekt.nazov.replace(/\.(xml|mpp)$/i, ""), kod: "", jazyk: "sk",
    cielovyTermin: plan.projekt.finish, polia, urovenOblasti: uroven, fazy, skupiny, oblasti,
    metriky: { postupProgramu: "suhrn", farby: { zelena: 70, modra: 40, jantarova: 10 }, pomalyPostup: 40,
      podstatnyPosunDni: 7, regresiaBodov: 10, nesuladCtDni: 14, nizkyPostupUlohy: 50, oknoNajblizsieTyzdne: 6 },
    kpi: kpi.slice(0, 6), karty, tema: "clean", tokeny: {},
    os: null };
}

// Polia MS Projectu podľa obsahu: kód záväzku (na míľnikoch, tvar písmená+číslice),
// štítok oblasti (málo krátkych hodnôt na mnohých úlohách), BP kód (veľa hodnôt na súhrnoch).
function repPoliaNavrh(plan){
  const stat = new Map();
  for (const u of plan.ulohy) for (const [f, v] of Object.entries(u.polia)) {
    if (!stat.has(f)) stat.set(f, { f, n: 0, naMilniku: 0, naSuhrne: 0, hodnoty: new Map(), dlzka: 0, kodovy: 0, ano: 0 });
    const s = stat.get(f); s.n++; if (u.milnik) s.naMilniku++; if (u.suhrn) s.naSuhrne++;
    s.hodnoty.set(v, (s.hodnoty.get(v) || 0) + 1); s.dlzka += v.length;
    if (/^[A-Za-z]{1,3}\d{1,3}[A-Za-z_\d]*([;,]\s*[A-Za-z]{1,3}\d.*)?$/.test(v.trim())) s.kodovy++;
    if (/^(áno|ano|nie|yes|no)$/i.test(v.trim())) s.ano++;
  }
  const vsetky = [...stat.values()];
  const n = plan.ulohy.length || 1;
  const vyber = (filter, skore) => { const k = vsetky.filter(filter).sort((a, b) => skore(b) - skore(a)); return k.length ? k[0].f : null; };
  const kodZavazku = vyber(s => s.naMilniku / s.n >= 0.6 && s.kodovy / s.n >= 0.6, s => s.n);
  const mmp = vyber(s => s.ano / s.n >= 0.9, s => s.n);
  const stitokOblasti = vyber(s => s.f !== kodZavazku && s.f !== mmp && s.hodnoty.size <= 40 && s.dlzka / s.n <= 12 && s.n / n >= 0.2, s => s.n);
  const bpKod = vyber(s => ![kodZavazku, mmp, stitokOblasti].includes(s.f) && s.hodnoty.size >= 10 && s.naSuhrne / s.n >= 0.5, s => s.hodnoty.size);
  const alias = f => { const p = plan.polia.find(x => x.fieldId === f); return p ? (p.alias || p.nazov) : f; };
  const o = { kodZavazku, stitokOblasti, bpKod, mmp };
  o.popis = {};
  for (const k of Object.keys(o)) if (k !== "popis" && o[k]) o.popis[k] = alias(o[k]);
  return o;
}

// ── 4. Model (§6) ───────────────────────────────────────────────
function repFazaZhoda(u, faza){
  const pr = faza.pravidlo || {};
  if (pr.lenMilniky && !u.milnik) return false;
  if (pr.pole && pr.hodnota != null) {
    const v = u.polia && u.polia[pr.pole];
    if (v == null || !repTokeny(v).map(repNorm).includes(repNorm(pr.hodnota))) return false;
    if (!pr.obsahuje || !pr.obsahuje.length) return true;
  }
  const n = repNorm(u.nazov);
  return (pr.obsahuje || []).some(t => t && n.indexOf(repNorm(t)) >= 0);
}

// Reprezentant fázy: prvé fázy najskorší NEhotový (inak najskorší), posledná najneskorší.
function repReprezentant(milniky, sposob, stavKuDnu){
  const s = milniky.filter(m => m.datum);
  if (!s.length) return null;
  const hotove = s.every(m => m.pct >= 100);
  let rep;
  if (sposob === "najneskorsi") rep = s.reduce((a, b) => (b.datum > a.datum ? b : a));
  else {
    const nehot = s.filter(m => m.pct < 100);
    rep = (nehot.length ? nehot : s).reduce((a, b) => (b.datum < a.datum ? b : a));
  }
  // Oneskorené (§6.4): nehotové a dátum < stav ku dňu. Okno osi sem nevstupuje (N7).
  const oneskorene = !hotove && !!stavKuDnu && rep.datum < stavKuDnu;
  return { datum: rep.datum, uid: rep.uid, pct: rep.pct, hotove, oneskorene, pocet: s.length,
    dniPoTermine: oneskorene ? repDni(rep.datum, stavKuDnu) : 0,
    kriticka: !!rep.kriticka && !hotove, rezervaDni: rep.rezervaDni == null ? null : rep.rezervaDni };   // R13: z plánu, nie odhad
}

function repFazyZUloh(ulohy, profil, stavKuDnu){
  const o = {};
  for (const f of profil.fazy) {
    const ms = ulohy.filter(u => repFazaZhoda(u, f)).map(u => ({ uid: u.uid, nazov: u.nazov, datum: u.finish, pct: u.pct, milnik: u.milnik,
      kriticka: !!u.kriticka, rezervaDni: u.rezervaDni == null ? null : u.rezervaDni }));
    o[f.kluc] = ms.length ? Object.assign(repReprezentant(ms, f.reprezentant, stavKuDnu) || {}, { milniky: ms }) : null;
  }
  return o;
}

function repModel(plan, profil, stavKuDnu){
  if (!stavKuDnu) throw new Error("Chýba stav ku dňu.");
  const strom = repStrom(plan);
  const m = profil.metriky || {};
  const drahy = [];
  for (const ob of profil.oblasti || []) {
    if (ob.zobrazit === false) continue;
    const korene = (ob.uids || []).map(uid => strom.index.get(uid)).filter(Boolean);
    const d = { kluc: ob.kluc, nazov: ob.nazov, kratky: ob.kratky || repKratky(ob.nazov), skupina: ob.skupina,
      uids: ob.uids || [], chyba: null, pct: null, pctMetoda: null, start: null, finish: null, fazy: {}, balicky: [],
      oneskorena: false, kriticka: false, poslednaHotova: false, poznamka: ob.poznamka || "" };
    if (!korene.length) { d.chyba = "Oblasť sa v pláne nenašla (UID " + (ob.uids || []).join(", ") + ")."; drahy.push(d); continue; }
    d.pct = korene.length === 1 ? korene[0].pct : Math.round(korene.reduce((s, u) => s + u.pct, 0) / korene.length);
    d.pctMetoda = korene.length === 1 ? "súhrnná úloha" : "priemer " + korene.length + " oblastí";
    for (const k of korene) { d.start = repMin(d.start, k.start); d.finish = repMax(d.finish, k.finish); }
    const vsetkyPotomkovia = korene.flatMap(k => strom.potomkovia(k.uid));
    d.fazy = repFazyZUloh(vsetkyPotomkovia, profil, stavKuDnu);
    // balíčky = deti oblasti, ktoré sú súhrnné
    for (const k of korene) for (const uid of strom.deti.get(k.uid) || []) {
      const b = strom.index.get(uid);
      if (!b.suhrn) continue;
      const pot = strom.potomkovia(uid);
      d.balicky.push({ uid, nazov: b.nazov, pct: b.pct, start: b.start, finish: b.finish, fazy: repFazyZUloh(pot, profil, stavKuDnu),
        ulohy: pot.map(u => ({ uid: u.uid, nazov: u.nazov, uroven: u.uroven - b.uroven, pct: u.pct, finish: u.finish, milnik: u.milnik, suhrn: u.suhrn })) });
    }
    const fz = profil.fazy.map(f => d.fazy[f.kluc]).filter(Boolean);
    d.oneskorena = fz.some(r => r.oneskorene);
    d.kriticka = fz.some(r => r.kriticka);
    const posl = profil.fazy.length ? d.fazy[profil.fazy[profil.fazy.length - 1].kluc] : null;
    d.poslednaHotova = !!(posl && posl.hotove);
    drahy.push(d);
  }
  const platne = drahy.filter(d => !d.chyba);
  const koren = plan.ulohy.find(u => u.uroven === 0);
  let program;
  if ((m.postupProgramu || "suhrn") === "suhrn" && koren) program = { pct: koren.pct, metoda: "súhrnná úloha programu (MS Project, vážené trvaním)" };
  else program = { pct: platne.length ? Math.round(platne.reduce((s, d) => s + d.pct, 0) / platne.length) : 0, metoda: "priemer " + platne.length + " oblastí" };
  const skupiny = (profil.skupiny || []).map(s => {
    const ds = platne.filter(d => d.skupina === s.kluc);
    return Object.assign({}, s, { pct: ds.length ? Math.round(ds.reduce((x, d) => x + d.pct, 0) / ds.length) : null, pocet: ds.length });
  });
  const prah = m.pomalyPostup != null ? m.pomalyPostup : 40;
  return {
    stavKuDnu, cielovyTermin: profil.cielovyTermin || plan.projekt.finish, program, skupiny, drahy,
    fazy: profil.fazy.map(f => ({ kluc: f.kluc, legenda: f.legenda, znacka: f.znacka })),
    pocty: { ulohy: plan.pocty.ulohy, drahy: platne.length, hotove: platne.filter(d => d.pct >= 100).length,
      nasadene: platne.filter(d => d.poslednaHotova).length, oneskorene: platne.filter(d => d.oneskorena).length,
      pomale: platne.filter(d => d.pct < prah).length, prahPomaly: prah },
    dniDoKonca: profil.cielovyTermin ? repDni(stavKuDnu, profil.cielovyTermin) : null,
    prierez: repPrierez(plan, profil), kriticka: repKritickaCesta(plan, profil, stavKuDnu) };
}

// Kritická cesta (R13, NAVRH §27): z rezervy a príznaku kritickosti, ktoré vypočítal
// MS Project — appka cestu nepočíta sama (kalendáre, obmedzenia a vyrovnanie zdrojov
// by sa rozišli s tým, čo PMO vidí v Projecte). Nehotové úlohy bez súhrnov: kritické
// podľa termínu, potom blízko kritickej (rezerva do prahu) podľa rezervy.
// Plán bez rezervy (starší import .mpp) → null: strana ani značky sa neukážu.
const REP_KRIT = { blizkoDni: 5 };
function repKritickaCesta(plan, profil, stavKuDnu){
  if (!plan.ulohy.some(u => u.rezervaDni != null)) return null;
  const m = profil.metriky || {}, prah = m.blizkoKritickejDni != null ? m.blizkoKritickejDni : REP_KRIT.blizkoDni;
  const ob = repOblastUloh(plan, profil);
  const polozka = u => { const o = ob.get(u.uid); return { uid: u.uid, nazov: u.nazov, oblast: o ? (o.kratky || repKratky(o.nazov)) : "", oblastKluc: o ? o.kluc : null, faza: repFazaUlohy(u, profil),
    datum: u.finish, pct: u.pct, milnik: !!u.milnik, kriticka: !!u.kriticka, rezervaDni: u.rezervaDni, poTermine: !!(stavKuDnu && u.finish && u.finish < stavKuDnu) }; };
  const otv = plan.ulohy.filter(u => !u.suhrn && u.pct < 100 && u.aktivna !== false && u.rezervaDni != null);
  const podlaDatumu = (a, b) => String(a.datum).localeCompare(String(b.datum)) || a.uid - b.uid;
  const krit = otv.filter(u => u.kriticka).map(polozka).sort(podlaDatumu);
  const blizko = otv.filter(u => !u.kriticka && u.rezervaDni > 0 && u.rezervaDni <= prah).map(polozka).sort((a, b) => a.rezervaDni - b.rezervaDni || podlaDatumu(a, b));
  return { prah, polozky: krit.concat(blizko), kriticke: krit.length, kritickeMilniky: krit.filter(x => x.milnik).length, blizko: blizko.length,
    zaporne: otv.filter(u => u.rezervaDni < 0).length, najmensia: otv.length ? Math.min(...otv.map(u => u.rezervaDni)) : null };
}
function repRezervaTxt(r){ return r == null ? "—" : (r > 0 ? "+" : r < 0 ? "−" : "") + String(Math.abs(r)).replace(".", ","); }
// Stav položky: záporná rezerva > po termíne (nehotové, termín pred stavom ku dňu) > kritická > blízko.
function repKritickaStav(x){ return x.rezervaDni < 0 ? "záporná rezerva" : x.poTermine ? "po termíne" : x.kriticka ? "kritická" : "blízko"; }
// Strana roadmapy: kritické úlohy a míľniky podľa termínu, potom blízko kritickej.
function repKritickaSnimka(KC, polozky, vybrane){
  const krit = polozky.filter(x => x.kriticka), bl = polozky.filter(x => !x.kriticka), zap = polozky.filter(x => x.rezervaDni < 0);
  return { kluc: "kriticka-cesta", typ: "tabulka", nazov: "Kritická cesta a rezerva", zahrnuta: vybrane("kriticka-cesta"),
    kicker: "Harmonogram", nadpis: "Kritická cesta a rezerva",
    sumar: [{ popis: "Kritické míľniky", hodnota: String(krit.filter(x => x.milnik).length), akcent: krit.length ? "amber" : "green" },
      { popis: "Kritické úlohy", hodnota: String(krit.filter(x => !x.milnik).length), akcent: krit.length ? "amber" : "green" },
      { popis: "Záporná rezerva", hodnota: String(zap.length), akcent: zap.length ? "red" : "green" },
      { popis: "Blízko kritickej (do " + KC.prah + " d)", hodnota: String(bl.length), akcent: "blue" }],
    tabulka: { stlpce: [{ n: "Termín", w: 0.1 }, { n: "Oblasť", w: 0.13 }, { n: "Fáza", w: 0.07 }, { n: "Úloha", w: 0.43 }, { n: "%", w: 0.07 }, { n: "Rezerva (d)", w: 0.09 }, { n: "Stav", w: 0.11 }],
      riadky: polozky.map(x => ({ b: [repDMR(x.datum), x.oblast || "—", x.faza || "", (x.milnik ? "◆ " : "") + x.nazov, x.pct + " %", repRezervaTxt(x.rezervaDni), repKritickaStav(x)],
        farby: { 0: x.poTermine ? "red" : null, 5: x.rezervaDni < 0 ? "red" : x.kriticka ? "amber" : null, 6: x.rezervaDni < 0 || x.poTermine ? "red" : x.kriticka ? "amber" : "blue" } })),
      prazdne: "Plán nemá kritické úlohy." } };
}

// Prierezový postup karty (§6.3): priemer % úloh so štítkom oblasti v poli
// štítku; ak je pole BP kódu, len úlohy s BP kódom (súhrnné požiadavky).
function repPrierez(plan, profil){
  const p = profil.polia || {};
  if (!p.stitokOblasti) return {};
  const o = {};
  for (const k of profil.karty || []) {
    if (!k.prierez) continue;
    const ob = (profil.oblasti || []).find(x => x.kluc === k.oblast);
    if (!ob) continue;
    const aliasy = (ob.aliasy && ob.aliasy.length ? ob.aliasy : [ob.kratky]).map(repNorm);
    const ul = plan.ulohy.filter(u => {
      const v = u.polia[p.stitokOblasti];
      if (v == null || !repTokeny(v).map(repNorm).some(t => aliasy.includes(t))) return false;
      return p.bpKod ? u.polia[p.bpKod] != null : u.suhrn;
    });
    if (ul.length) o[k.oblast] = { pct: Math.round(ul.reduce((s, u) => s + u.pct, 0) / ul.length), pocet: ul.length };
  }
  return o;
}

// ── 5. Kontrola dát (§6.5): zviditeľniť, neopravovať ────────────
function repKontroly(model, plan, profil, volby){
  const o = [], jeSviatok = volby && volby.jeSviatok;
  const fazy = profil.fazy || [];
  const prva = fazy[0], posl = fazy[fazy.length - 1];
  for (const d of model.drahy) {
    if (d.chyba) { o.push({ kod: "nenajdena", uroven: "chyba", draha: d.kluc, text: d.kratky + ": " + d.chyba }); continue; }
    const maNiektoru = fazy.some(f => d.fazy[f.kluc]);
    if (!maNiektoru && fazy.length) { o.push({ kod: "bez-milnikov", uroven: "info", draha: d.kluc, text: d.kratky + ": oblasť nemá ani jeden fázový míľnik." }); continue; }
    if (prva && !d.fazy[prva.kluc] && fazy.slice(1).some(f => d.fazy[f.kluc]))
      o.push({ kod: "chyba-faza", uroven: "upozornenie", draha: d.kluc, text: d.kratky + ": chýba míľnik fázy " + prva.kluc + ", neskoršie fázy sú naplánované." });
    // poradie fáz po balíčkoch (alebo za oblasť, keď balíčky fázy nemajú)
    const celky = d.balicky.filter(b => fazy.some(f => b.fazy[f.kluc]));
    const kontroluj = celky.length ? celky.map(b => ({ meno: b.nazov, fazy: b.fazy })) : [{ meno: d.kratky, fazy: d.fazy }];
    for (const c of kontroluj) for (let i = 1; i < fazy.length; i++) {
      const a = c.fazy[fazy[i - 1].kluc], b = c.fazy[fazy[i].kluc];
      if (a && b && a.datum && b.datum && b.datum < a.datum)
        o.push({ kod: "poradie", uroven: "upozornenie", draha: d.kluc, text: repKratky(c.meno) + ": " + fazy[i].kluc + " (" + repDMR(b.datum) + ") je pred " + fazy[i - 1].kluc + " (" + repDMR(a.datum) + ")." });
    }
    for (const f of fazy) {
      const r = d.fazy[f.kluc];
      if (!r) continue;
      for (const mi of r.milniky) {
        if (mi.pct < 100 && mi.datum && d.finish && +mi.datum.slice(0, 4) < +d.finish.slice(0, 4))
          o.push({ kod: "stary-rok", uroven: "upozornenie", draha: d.kluc, text: d.kratky + ": nehotový míľnik " + f.kluc + " má dátum " + repDMR(mi.datum) + " (rok pred koncom oblasti)." });
        if (jeSviatok && mi.pct < 100 && mi.datum && jeSviatok(String(mi.datum).slice(0, 10)))
          o.push({ kod: "sviatok", uroven: "upozornenie", draha: d.kluc, text: d.kratky + ": nehotový míľnik " + f.kluc + " („" + mi.nazov + "“) má dátum " + repDMR(mi.datum) + " — deň pracovného pokoja." });
        if (!mi.milnik && !(f.pravidlo && f.pravidlo.lenMilniky))
          o.push({ kod: "nie-milnik", uroven: "info", draha: d.kluc, text: d.kratky + ": úloha fázy " + f.kluc + " nie je v pláne označená ako míľnik („" + mi.nazov + "“)." });
      }
    }
  }
  if (posl && model.cielovyTermin) for (const d of model.drahy) {
    const r = d.fazy && d.fazy[posl.kluc];
    if (r && r.datum && r.datum > model.cielovyTermin)
      o.push({ kod: "po-cieli", uroven: "upozornenie", draha: d.kluc, text: d.kratky + ": " + posl.kluc + " " + repDMR(r.datum) + " je po cieľovom termíne programu (" + repDMR(model.cielovyTermin) + ")." });
  }
  // Rezerva (R13): záporná = termín alebo obmedzenie v pláne sa nedá dodržať — MS Project to vypočítal sám
  const zap = plan.ulohy.filter(u => u.rezervaDni != null && u.rezervaDni < 0 && u.pct < 100 && !u.suhrn);
  if (zap.length) {
    const naj = Math.min(...zap.map(u => u.rezervaDni));
    o.push({ kod: "zaporna-rezerva", uroven: "upozornenie", draha: null, text: zap.length + " " + repSklon(zap.length, "úloha má", "úlohy majú", "úloh má") +
      " v pláne zápornú rezervu (najviac " + repRezervaTxt(naj) + " dní) — termín alebo obmedzenie v pláne sa nedá dodržať." });
  }
  if (plan.projekt && plan.projekt.rezervaNespolahliva)
    o.push({ kod: "rezerva-mpp", uroven: "info", draha: null, text: "Rezervu úloh z .mpp sa nepodarilo spoľahlivo prečítať — kritická cesta sa v reporte neukáže. Uložte plán ako XML a nahrajte ho znova." });
  return o;
}

// ── 6. Registre z Excelu (§4.2–4.5) ─────────────────────────────
// Definície stĺpcov a číselníkov sú JEDINÉ — z nich sa skladá import aj
// šablóny na stiahnutie (§4.6).
const REP_CISELNIKY = {
  stavIssue: [
    { kluc: "nove", nazov: "Nové", aktivny: true, slova: ["new", "nove", "open", "otvoren"] },
    { kluc: "riesi", nazov: "V riešení", aktivny: true, slova: ["in progress", "progress", "v riesen", "riesi sa"] },
    { kluc: "eskalovane", nazov: "Eskalované", aktivny: true, slova: ["escalat", "eskal"] },
    { kluc: "vratene", nazov: "Vrátené", aktivny: false, slova: ["return", "vraten"] },
    { kluc: "vyriesene", nazov: "Vyriešené", aktivny: false, slova: ["resolved", "vyriesen", "done"] },
    { kluc: "uzavrete", nazov: "Uzavreté", aktivny: false, slova: ["closed", "uzavret", "zatvoren"] } ],
  priorita: [
    { kluc: "critical", nazov: "Critical", slova: ["crit", "kritick"] },
    { kluc: "high", nazov: "High", slova: ["high", "vysok"] },
    { kluc: "medium", nazov: "Medium", slova: ["med", "stredn"] },
    { kluc: "low", nazov: "Low", slova: ["low", "nizk"] } ],
  stavZistenia: [
    { kluc: "otvorene", nazov: "Otvorené", aktivny: true, slova: ["otvoren", "open", "nove"] },
    { kluc: "riesi", nazov: "V riešení", aktivny: true, slova: ["v riesen", "progress"] },
    { kluc: "uzavrete", nazov: "Uzavreté", aktivny: false, slova: ["uzavret", "closed", "splnen"] },
    { kluc: "zrusene", nazov: "Zrušené", aktivny: false, slova: ["zrusen", "cancel"] } ],
  sulad: [
    { kluc: "nesulad", nazov: "Nesúlad", slova: ["nesulad"] },
    { kluc: "ciastocny", nazov: "Čiastočný súlad", slova: ["ciastocn"] },
    { kluc: "nedefinovane", nazov: "Nie je definované v metodike", slova: ["nie je definovan", "nedefinovan"] },
    { kluc: "sulad", nazov: "Súlad", slova: ["sulad"] } ],
  stavDep: [
    { kluc: "identifikovana", nazov: "Identifikovaná", aktivny: true, slova: ["identifik"] },
    { kluc: "dohodnuta", nazov: "Dohodnutá", aktivny: true, slova: ["dohodnut"] },
    { kluc: "riesi", nazov: "V riešení", aktivny: true, slova: ["v riesen", "progress"] },
    { kluc: "ohrozena", nazov: "Ohrozená", aktivny: true, slova: ["ohrozen", "at risk"] },
    { kluc: "blokuje", nazov: "Blokuje", aktivny: true, slova: ["blokuj", "block"] },
    { kluc: "splnena", nazov: "Splnená", aktivny: false, slova: ["splnen", "done", "closed"] },
    { kluc: "zrusena", nazov: "Zrušená", aktivny: false, slova: ["zrusen", "cancel"] } ],
  typDep: [
    { kluc: "dodavka", nazov: "Dodávka", slova: ["dodavk", "deliver"] },
    { kluc: "rozhodnutie", nazov: "Rozhodnutie", slova: ["rozhodnut", "decision"] },
    { kluc: "data", nazov: "Dáta / integrácia", slova: ["data", "integrac"] },
    { kluc: "prostredie", nazov: "Prostredie / infraštruktúra", slova: ["prostred", "infra"] },
    { kluc: "kapacita", nazov: "Kapacita / zdroj", slova: ["kapacit", "zdroj", "resource"] },
    { kluc: "externa", nazov: "Legislatíva / externá", slova: ["legisl", "extern"] },
    { kluc: "ine", nazov: "Iné", slova: ["ine", "other"] } ] };

function repCiselnik(meno, hodnota){
  const n = repNorm(hodnota);
  if (!n) return null;
  for (const p of REP_CISELNIKY[meno] || []) if (repNorm(p.nazov) === n) return p;
  // dlhšie slová prvé („nesulad“ pred „sulad“, „in progress“ pred „progress“)
  const vsetky = [];
  for (const p of REP_CISELNIKY[meno] || []) for (const s of p.slova) vsetky.push([s, p]);
  vsetky.sort((a, b) => b[0].length - a[0].length);
  for (const [s, p] of vsetky) if (n === s || n.indexOf(s) >= 0) return p;
  return null;
}

const REP_REGISTRE = {
  issue: { nazov: "Issue Log", harok: ["issue log", "issue"], stlpce: [
    { kluc: "id", nazov: "Issue ID", hladaj: ["issue id", "id"], povinny: true },
    { kluc: "zavislosti", nazov: "Dependency ID", hladaj: ["dependency id", "dependency", "zavislost"], viac: true },
    { kluc: "oblast", nazov: "Oblasť", hladaj: ["field", "oblast"], viac: true },
    { kluc: "ct", nazov: "Commitment tracker", hladaj: ["commitment tracker", "commitnmetnt tracker", "commitment", "zavazok"], viac: true },
    { kluc: "vznik", nazov: "Dátum vzniku", hladaj: ["datum vzniku", "vznik", "created"], typ: "datum" },
    { kluc: "kategoria", nazov: "Kategória", hladaj: ["kategoria", "category"] },
    { kluc: "popis", nazov: "Popis", hladaj: ["popis", "description"], povinny: true },
    { kluc: "dopad", nazov: "Dopad", hladaj: ["impact", "dopad"] },
    { kluc: "priorita", nazov: "Priorita", hladaj: ["priority", "priorita"], ciselnik: "priorita" },
    { kluc: "zadavatel", nazov: "Zadávateľ", hladaj: ["zadavatel", "reporter"], osoba: true, predvolene: false },
    { kluc: "riesitel", nazov: "Riešiteľ", hladaj: ["riesitel", "resolver", "owner"], osoba: true },
    { kluc: "termin", nazov: "Cieľový dátum", hladaj: ["cielovy datum", "cielovy", "target date", "due"], typ: "datum" },
    { kluc: "riesenie", nazov: "Riešenie / akcia", hladaj: ["riesenie", "akcia", "action"] },
    { kluc: "rozhodnutie", nazov: "Požadované rozhodnutie", hladaj: ["pozadovane rozhodnutie", "decision"] },
    { kluc: "stav", nazov: "Stav", hladaj: ["status", "stav"], ciselnik: "stavIssue", povinny: true },
    { kluc: "qa", nazov: "QA", hladaj: ["qa"], presne: true, osoba: true, predvolene: false },
    { kluc: "eskalacia", nazov: "Eskalované na", hladaj: ["eskalovane na", "eskalovane", "escalated to", "escalat"] },
    { kluc: "poznamka", nazov: "Poznámka", hladaj: ["poznamka", "note"] },
    { kluc: "dalsieKroky", nazov: "Ďalšie kroky", hladaj: ["next steps", "dalsie kroky"] } ] },
  ct: { nazov: "Commitment Tracker", harok: ["commitments", "commit", "zavaz"], siroky: true, stlpce: [
    { kluc: "id", nazov: "ID", hladaj: ["id"], presne: true, povinny: true },
    { kluc: "wbs", nazov: "WBS", hladaj: ["mpp wbs", "wbs"] },
    { kluc: "oblast", nazov: "Oblasť", hladaj: ["oblast", "area"] },
    { kluc: "dodavka", nazov: "Dodávka", hladaj: ["modul / dodavka", "dodavka", "modul", "deliverable"] },
    { kluc: "brana", nazov: "Míľnik", hladaj: ["milnik", "milestone", "brana"], povinny: true },
    { kluc: "dod", nazov: "Definícia hotového", hladaj: ["definicia hotoveho", "dod"] },
    { kluc: "vlastnik", nazov: "Vlastník", hladaj: ["vlastnik", "owner"], osoba: true, predvolene: false },
    { kluc: "baseline", nazov: "Baseline", hladaj: ["baseline"], typ: "datum" },
    { kluc: "krit", nazov: "Kritická cesta", hladaj: ["krit. cesta", "kriticka cesta", "critical"] },
    { kluc: "poznamka", nazov: "Poznámka", hladaj: ["poznamka", "note"] },
    { kluc: "zavislosti", nazov: "Závislosti", hladaj: ["zavislosti", "prerekvizity", "dependenc"], viac: true } ] },
  dep: { nazov: "Dependency Log", harok: ["dependency", "zavislost"], stlpce: [
    { kluc: "id", nazov: "DEP ID", hladaj: ["dep id", "id"], povinny: true },
    { kluc: "nazov", nazov: "Názov", hladaj: ["nazov", "title"], povinny: true },
    { kluc: "popis", nazov: "Popis", hladaj: ["popis", "description"] },
    { kluc: "typ", nazov: "Typ", hladaj: ["typ", "type"], ciselnik: "typDep", povinny: true },
    { kluc: "poskytovatel", nazov: "Poskytovateľ", hladaj: ["poskytovatel", "provider", "od"], povinny: true },
    { kluc: "prijemca", nazov: "Príjemca", hladaj: ["prijemca", "receiver", "pre"], povinny: true },
    { kluc: "oblast", nazov: "Oblasť", hladaj: ["oblast", "area"], viac: true },
    { kluc: "vazba", nazov: "Väzba na plán", hladaj: ["vazba na plan", "vazba", "milestone"], viac: true },
    { kluc: "potrebne", nazov: "Potrebné do", hladaj: ["potrebne do", "needed by"], typ: "datum", povinny: true },
    { kluc: "prislub", nazov: "Prisľúbené k", hladaj: ["prislubene k", "prislub", "committed"], typ: "datum" },
    { kluc: "stav", nazov: "Stav", hladaj: ["stav", "status"], ciselnik: "stavDep", povinny: true },
    { kluc: "dopad", nazov: "Dopad pri nesplnení", hladaj: ["dopad pri nesplneni", "dopad", "impact"], ciselnik: "priorita", povinny: true },
    { kluc: "vlastnik", nazov: "Vlastník", hladaj: ["vlastnik", "owner"] },
    { kluc: "issue", nazov: "Súvisiace issue", hladaj: ["suvisiace issue", "issue"], viac: true },
    { kluc: "aktualizacia", nazov: "Posledná aktualizácia", hladaj: ["posledna aktualizacia", "aktualizac", "updated"], typ: "datum" },
    { kluc: "poznamka", nazov: "Ďalší krok / poznámka", hladaj: ["dalsi krok", "poznamka", "next"] } ] },
  zistenia: { nazov: "Register zistení", harok: ["register", "zisten", "finding"], stlpce: [
    { kluc: "id", nazov: "ID", hladaj: ["id"], presne: true, povinny: true },
    { kluc: "oblast", nazov: "Oblasť", hladaj: ["oblast", "area"] },
    { kluc: "zistenie", nazov: "Zistenie (QA)", hladaj: ["zistenie", "finding"], povinny: true },
    { kluc: "zavaznost", nazov: "Závažnosť", hladaj: ["zavaznost", "severity"], ciselnik: "priorita" },
    { kluc: "odporucanie", nazov: "Odporúčanie / nápravné opatrenie", hladaj: ["napravne", "odporucanie / napravne", "opatrenie"] },
    { kluc: "zodpovednost", nazov: "Zodpovednosť", hladaj: ["zodpovednost", "responsib"] },
    { kluc: "termin", nazov: "Termín", hladaj: ["termin", "due"], typ: "datum" },
    { kluc: "stav", nazov: "Stav", hladaj: ["stav", "status"], ciselnik: "stavZistenia" },
    { kluc: "sulad", nazov: "Súlad s metodikou", hladaj: ["sulad", "metodik"], ciselnik: "sulad" },
    { kluc: "buduce", nazov: "Odporúčanie pre budúce projekty", hladaj: ["buduc", "lessons"] } ] } };

// Dátum z bunky Excelu: sériové číslo, ISO, d.m.rrrr; „6/30/26“ = americký M/D/RR
// (tak ho vracia Excel uložený s US formátom). Text ostane textom (§4.2).
function repDatumZBunky(v){
  if (v == null || v === "") return { datum: null, text: "", problem: null };
  if (typeof v === "number") {
    if (v > 20000 && v < 80000) return { datum: new Date(Math.round((v - 25569) * REP_DEN)).toISOString().slice(0, 10), text: "", problem: null };
    return { datum: null, text: String(v), problem: "číslo nie je dátum" };
  }
  if (v instanceof Date) return { datum: new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())).toISOString().slice(0, 10), text: "", problem: null };
  const s = String(v).trim();
  const iso = repDatum(s); if (iso) return { datum: iso, text: "", problem: null };
  const over = (r, mes, den) => {
    const d = new Date(Date.UTC(r, mes - 1, den));
    return d.getUTCFullYear() === r && d.getUTCMonth() === mes - 1 && d.getUTCDate() === den ? d.toISOString().slice(0, 10) : null;
  };
  let m = s.match(/^(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{2,4})$/);
  if (m) { const r = +m[3] < 100 ? 2000 + +m[3] : +m[3]; const d = over(r, +m[2], +m[1]); return d ? { datum: d, text: "", problem: null } : { datum: null, text: s, problem: "neplatný dátum" }; }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) { const r = +m[3] < 100 ? 2000 + +m[3] : +m[3]; const d = over(r, +m[1], +m[2]); return d ? { datum: d, text: "", problem: "americký tvar M/D/RR" } : { datum: null, text: s, problem: "neplatný dátum" }; }
  if (/^\d{1,2}\s*\.\s*\d{1,2}\s*\.?$/.test(s)) return { datum: null, text: s, problem: "dátum bez roka" };
  return { datum: null, text: s, problem: null };
}

// Mapovanie hlavičky: presná zhoda > začiatok > podreťazec; každý stĺpec raz.
function repMapujHlavicku(hlavicka, def){
  const h = hlavicka.map(x => repNorm(x));
  const kand = [];
  for (const s of def.stlpce) s.hladaj.forEach((t, poradie) => {
    const tn = repNorm(t);
    h.forEach((x, i) => {
      if (!x) return;
      let skore = x === tn ? 3 : s.presne ? 0 : x.startsWith(tn) ? 2 : x.indexOf(tn) >= 0 ? 1 : 0;
      if (skore) kand.push({ kluc: s.kluc, i, skore, dlzka: tn.length, poradie });
    });
  });
  kand.sort((a, b) => b.skore - a.skore || b.dlzka - a.dlzka || a.poradie - b.poradie || a.i - b.i);
  const mapa = {}, pouzite = new Set();
  for (const k of kand) if (mapa[k.kluc] == null && !pouzite.has(k.i)) { mapa[k.kluc] = k.i; pouzite.add(k.i); }
  return mapa;
}

// Načíta hárok registra (XLSX = SheetJS). Hlavičku nehádame počtom buniek:
// vyhrá riadok s najviac rozpoznanými stĺpcami medzi prvými 15.
function repRegisterZXlsx(XLSX, data, druh, volby){
  const def = REP_REGISTRE[druh];
  if (!def) throw new Error("Neznámy register: " + druh);
  volby = volby || {};
  const wb = XLSX.read(data, { type: data instanceof ArrayBuffer ? "array" : "buffer", cellDates: false });
  const mena = wb.SheetNames;
  const harok = volby.harok && mena.includes(volby.harok) ? volby.harok
    : (def.harok.map(h => mena.find(m => repNorm(m) === h)).find(Boolean) || def.harok.map(h => mena.find(m => repNorm(m).indexOf(h) >= 0)).find(Boolean) || mena[0]);
  const ws = wb.Sheets[harok];
  const posun = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]).s.r : 0;   // hárok nemusí začínať riadkom 1
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: true });
  return repRegisterZRiadkov(rows, druh, volby, { harok, preskoceneHarky: mena.filter(m => m !== harok), posun });
}
// Jedno pravidlo pre import z Excelu aj úpravu v appke (R10): z mriežky buniek
// (riadky polí, hlavička medzi prvými 15) vznikne ten istý výťah a protokol.
function repRegisterZRiadkov(rows, druh, volby, info){
  const def = REP_REGISTRE[druh];
  if (!def) throw new Error("Neznámy register: " + druh);
  volby = volby || {}; info = info || {};
  const harok = info.harok || null, posun = info.posun || 0;
  let najlepsi = -1, mapa = null, skore = -1;
  for (let r = 0; r < Math.min(15, rows.length); r++) {
    const mp = repMapujHlavicku(rows[r].map(String), def);
    const n = Object.keys(mp).length + def.stlpce.filter(s => s.povinny && mp[s.kluc] != null).length;
    if (n > skore) { skore = n; najlepsi = r; mapa = mp; }
  }
  const protokol = { register: druh, harok, preskoceneHarky: info.preskoceneHarky || [], riadokHlavicky: najlepsi + 1 + posun,
    rozpoznane: [], chybajucePovinne: [], nerozpoznane: [], riadky: 0, bezId: 0, duplicitneId: [], datumy: { americke: 0, bezRoka: 0, neplatne: 0, text: 0 },
    nezname: {}, osobneVynechane: [] };
  if (najlepsi < 0) return { riadky: [], protokol };
  const hl = rows[najlepsi].map(String);
  const osobneVypnute = volby.osoby || {}, vynechane = new Set();
  for (const s of def.stlpce) {
    if (mapa[s.kluc] == null) { if (s.povinny) protokol.chybajucePovinne.push(s.nazov); continue; }
    if (s.osoba && (osobneVypnute[s.kluc] != null ? !osobneVypnute[s.kluc] : s.predvolene === false)) { protokol.osobneVynechane.push(hl[mapa[s.kluc]]); vynechane.add(mapa[s.kluc]); delete mapa[s.kluc]; continue; }
    protokol.rozpoznane.push({ pole: s.kluc, stlpec: hl[mapa[s.kluc]] });
  }
  // CT: stĺpce záväzkov podľa dodávateľov (široký formát → dlhý, §4.2)
  const commity = def.siroky ? hl.map((x, i) => ({ x, i })).filter(o => /^commit/i.test(repNorm(o.x))).map(o => ({ i: o.i, dodavatel: o.x.replace(/^\s*commit\s*/i, "").replace(/\s+/g, " ").trim() || o.x })) : [];
  if (def.siroky) protokol.dodavatelia = commity.map(c => c.dodavatel);
  const pouzite = new Set([...Object.values(mapa), ...vynechane, ...commity.map(c => c.i)]);
  protokol.nerozpoznane = hl.map((x, i) => ({ x, i })).filter(o => o.x && !pouzite.has(o.i)).map(o => o.x);
  const videne = new Map(), riadky = [];
  let dodavkaKontext = {};
  for (let r = najlepsi + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row.some(x => String(x).trim() !== "")) continue;
    const surId = mapa.id != null ? String(row[mapa.id]).trim() : "";
    if (/^[■►▪●]/.test(surId)) { if (def.siroky) dodavkaKontext = { sekcia: surId.replace(/^[■►▪●]\s*/, "") }; continue; }
    const z = { riadok: r + 1 + posun };
    for (const s of def.stlpce) {
      if (mapa[s.kluc] == null) continue;
      const v = row[mapa[s.kluc]];
      if (s.typ === "datum") {
        const d = repDatumZBunky(v);
        z[s.kluc] = d.datum; if (d.text) z[s.kluc + "Text"] = d.text;
        if (d.problem === "americký tvar M/D/RR") protokol.datumy.americke++;
        else if (d.problem === "dátum bez roka") protokol.datumy.bezRoka++;
        else if (d.problem === "neplatný dátum") protokol.datumy.neplatne++;
        else if (d.text) protokol.datumy.text++;
      } else if (s.viac) z[s.kluc] = repTokeny(v);
      else z[s.kluc] = typeof v === "number" ? String(v) : String(v == null ? "" : v).trim();
      if (s.ciselnik && z[s.kluc]) {
        const p = repCiselnik(s.ciselnik, z[s.kluc]);
        if (p) { z[s.kluc + "Kluc"] = p.kluc; if (p.aktivny != null && s.kluc === "stav") z.aktivny = p.aktivny; }
        else (protokol.nezname[s.kluc] = protokol.nezname[s.kluc] || []).includes(z[s.kluc]) || protokol.nezname[s.kluc].push(z[s.kluc]);
      }
    }
    if (druh === "issue" || druh === "dep" || druh === "zistenia") {
      // prázdny stav = neznámy, počíta sa ako aktívny s upozornením (N14)
      if (!z.stav) { z.aktivny = true; z.stavNeznamy = true; protokol.prazdnyStav = (protokol.prazdnyStav || 0) + 1; }
      else if (z.aktivny == null) z.aktivny = true;
    }
    if (druh === "zistenia" && z.sulad) { const i = z.sulad.indexOf("—"); z.suladKomentar = i >= 0 ? z.sulad.slice(i + 1).trim() : ""; }
    if (druh === "dep" && z.id) z.id = repDepKanon(z.id);
    if (def.siroky) {
      // dodávka: polia z prvého riadka platia pre ďalšie dve brány
      const zakl = repKanonKod(surId).replace(/[TEP]$/, "");
      if (z.oblast || z.dodavka || z.wbs) dodavkaKontext = Object.assign({ sekcia: dodavkaKontext.sekcia }, { kod: zakl, oblast: z.oblast, dodavka: z.dodavka, wbs: z.wbs });
      if (dodavkaKontext.kod === zakl) { z.oblast = z.oblast || dodavkaKontext.oblast; z.dodavka = z.dodavka || dodavkaKontext.dodavka; z.wbs = z.wbs || dodavkaKontext.wbs; }
      z.sekcia = dodavkaKontext.sekcia || "";
      if (typeof row[mapa.wbs] === "number" && row[mapa.wbs] > 20000) (protokol.wbsAkoDatum = protokol.wbsAkoDatum || []).push(surId);
      z.kod = repKanonKod(surId); z.zakladnyKod = zakl;
      z.commity = commity.map(c => {
        const v = row[c.i], n = repNorm(v);
        if (v === "" || v == null) return null;
        if (n === "x") return { dodavatel: c.dodavatel, stav: "x" };
        if (/^n\/?a\b|^na\b/.test(n)) return { dodavatel: c.dodavatel, stav: "na", text: String(v) };
        if (n.indexOf("dodan") >= 0) return { dodavatel: c.dodavatel, stav: "dodane" };
        const d = repDatumZBunky(v);
        if (d.datum) return { dodavatel: c.dodavatel, stav: "datum", datum: d.datum };
        protokol.datumy.neplatne += d.problem === "neplatný dátum" ? 1 : 0;
        return { dodavatel: c.dodavatel, stav: "text", text: d.text };
      }).filter(Boolean);
      const datumy = z.commity.filter(c => c.stav === "datum").map(c => c.datum).sort();
      z.commit = datumy.length ? datumy[datumy.length - 1] : null;      // najneskorší commit, BEZ baseline (N15)
      z.dodane = z.commity.some(c => c.stav === "dodane");
    }
    if (!z.id) { protokol.bezId++; z.id = ""; }
    const kl = druh === "ct" ? z.kod : repNorm(z.id);
    if (kl) { const n = (videne.get(kl) || 0) + 1; videne.set(kl, n); if (n > 1) { protokol.duplicitneId.push(z.id); z.kluc = kl + "#" + n; } else z.kluc = kl; }
    else z.kluc = "riadok" + (r + 1 + posun);
    riadky.push(z);
  }
  protokol.riadky = riadky.length;
  return { riadky, protokol };
}
function repDepKanon(id){
  const m = String(id).toUpperCase().replace(/\s/g, "").match(/^DEP-?(\d+)$/);
  return m ? "DEP-" + m[1].padStart(3, "0") : String(id).trim();
}

// ── 7. Issue Log — KPI (§6.8; definícia eskalácie v profile, N13) ─
function repIssueKpi(riadky, profil, stavKuDnu){
  const urovne = ((profil && profil.eskalaciaUrovne) || []).map(repNorm);
  const bez = ["", "n/a", "na", "nie", "-", "none", "bez eskalacie"];
  const jeEsk = z => { const n = repNorm(z.eskalacia); if (bez.includes(n)) return false; return urovne.length ? urovne.includes(n) : true; };
  const akt = riadky.filter(z => z.aktivny && !(z.anotacia && z.anotacia.nezapocitat));
  return { aktivne: akt.length, kriticke: akt.filter(z => z.prioritaKluc === "critical").length, vysoke: akt.filter(z => z.prioritaKluc === "high").length,
    eskalovane: akt.filter(jeEsk).length, eskalovaneStav: akt.filter(z => z.stavKluc === "eskalovane").length,
    poTermine: akt.filter(z => z.termin && stavKuDnu && z.termin < stavKuDnu).length, bezTerminu: akt.filter(z => !z.termin).length,
    neznamyStav: riadky.filter(z => z.stavNeznamy).length, spolu: riadky.length };
}

// ── 8. Súlad záväzkov s plánom (§6.6) ───────────────────────────
// „x“ v bunke dodávateľa = dodávateľ je určený, termín ešte nedal (Roman 26. 10. 2026) — záväzok nie je úplný.
const REP_CT_PORADIE = ["SPLNENE", "CHYBA_V_PLANE", "PO_TERMINE", "PLAN_NESKOR", "DATUM_NESULAD", "CAKA_NA_TERMIN", "BEZ_DATUMU", "V_SULADE"];
const REP_CT_POPIS = { SPLNENE: "Splnené", CHYBA_V_PLANE: "Chýba v pláne", PO_TERMINE: "Po termíne", PLAN_NESKOR: "Plán neskôr ako záväzok",
  DATUM_NESULAD: "Nesúlad dátumov", CAKA_NA_TERMIN: "Čaká na termín dodávateľa", BEZ_DATUMU: "Bez dátumu záväzku", V_SULADE: "V súlade" };
function repCtSulad(plan, profil, ctRiadky, stavKuDnu, anotacie){
  const pole = profil.polia && profil.polia.kodZavazku;
  const strom = repStrom(plan);
  const podlaKodu = new Map();
  if (pole) for (const u of plan.ulohy) for (const t of repTokeny(u.polia[pole])) {
    const k = repKanonKod(t); if (!k || /^N\/?A$/.test(k)) continue;
    if (!podlaKodu.has(k) || (u.finish || "") > (podlaKodu.get(k).finish || "")) podlaKodu.set(k, u);   // najneskorší koniec
  }
  const drahaPre = uid => {
    let x = uid;
    while (x != null) { const ob = (profil.oblasti || []).find(o => (o.uids || []).includes(x)); if (ob) return ob.kluc; x = strom.rodic.get(x); }
    return null;
  };
  const anot = anotacie || {};
  const nesulad = (profil.metriky && profil.metriky.nesuladCtDni) || 14;
  const vysl = [];
  const pouzite = new Set();
  for (const z of ctRiadky) {
    if (!z.kod) continue;
    const a = anot[z.kluc] || {};
    const u = a.uid != null ? strom.index.get(a.uid) : podlaKodu.get(z.kod);
    if (u) pouzite.add(z.kod);
    const priz = [];
    const hotove = u && u.pct >= 100;
    if (hotove || z.dodane) priz.push("SPLNENE");
    if (!u) priz.push("CHYBA_V_PLANE");
    const cakaNa = (z.commity || []).filter(c => c.stav === "x").map(c => c.dodavatel);
    if (cakaNa.length && !hotove && !z.dodane) priz.push("CAKA_NA_TERMIN");
    if (!z.commit) priz.push("BEZ_DATUMU");
    if (z.commit && !hotove && stavKuDnu && z.commit < stavKuDnu) priz.push("PO_TERMINE");
    if (u && z.commit && u.finish && u.finish > z.commit) priz.push("PLAN_NESKOR");
    const delta = u && z.commit && u.finish ? repDni(z.commit, u.finish) : null;
    if (delta != null && Math.abs(delta) > nesulad) priz.push("DATUM_NESULAD");
    if (!priz.length) priz.push("V_SULADE");
    let hlavny = REP_CT_PORADIE.find(p => priz.includes(p));
    if (a.stav && REP_CT_POPIS[a.stav]) hlavny = a.stav;            // ručný prepis s dôvodom má prednosť
    vysl.push({ kluc: z.kluc, id: z.id, kod: z.kod, brana: z.brana, dodavka: z.dodavka, oblastCt: z.oblast, sekcia: z.sekcia,
      commit: z.commit, baseline: z.baseline, posunOprotiBaseline: z.commit && z.baseline ? repDni(z.baseline, z.commit) : null,
      uloha: u ? { uid: u.uid, nazov: u.nazov, finish: u.finish, pct: u.pct } : null, draha: u ? drahaPre(u.uid) : null,
      deltaDni: delta, priznaky: priz, hlavny, cakaNa, prepis: a.stav ? { stav: a.stav, dovod: a.dovod || "" } : null, rucnaVazba: a.uid != null });
  }
  const planBezZavazku = [...podlaKodu.keys()].filter(k => !pouzite.has(k));
  const pocty = {};
  for (const p of REP_CT_PORADIE) pocty[p] = vysl.filter(v => v.hlavny === p).length;
  const vNesulade = vysl.filter(v => ["CHYBA_V_PLANE", "PO_TERMINE", "PLAN_NESKOR", "DATUM_NESULAD"].includes(v.hlavny)).length;
  return { zavazky: vysl, pocty, vNesulade, sparovane: vysl.filter(v => v.uloha).length, planBezZavazku };
}

// ── 9. Dependency log — príznaky (§4.5) ─────────────────────────
function repDepVyhodnot(depRiadky, plan, profil, ct, stavKuDnu, issueRiadky){
  const pole = profil.polia && profil.polia.kodZavazku;
  const ulohaPodlaKodu = new Map(), ulohaPodlaWbs = new Map();
  if (pole) for (const u of plan.ulohy) for (const t of repTokeny(u.polia[pole])) {
    const k = repKanonKod(t); if (!ulohaPodlaKodu.has(k) || (u.finish || "") > (ulohaPodlaKodu.get(k).finish || "")) ulohaPodlaKodu.set(k, u);
  }
  for (const u of plan.ulohy) { if (u.wbs) ulohaPodlaWbs.set(String(u.wbs), u); if (u.outline) ulohaPodlaWbs.set(String(u.outline), u); }
  const ctKody = new Set(((ct && ct.zavazky) || []).map(z => z.kod));
  const issueIds = new Set((issueRiadky || []).map(z => repNorm(z.id)));
  const vysl = depRiadky.map(z => {
    const priz = [];
    const akt = z.aktivny !== false;
    const milniky = [], osirele = [];
    for (const t of z.vazba || []) {
      const k = repKanonKod(t);
      const u = ulohaPodlaKodu.get(k) || ulohaPodlaWbs.get(String(t).trim());
      if (u) milniky.push({ kod: t, uid: u.uid, nazov: u.nazov, finish: u.finish, pct: u.pct });
      else if (!ctKody.has(k)) osirele.push(t);
    }
    const kedy = z.prislub || z.potrebne;
    if (akt && z.potrebne && stavKuDnu && z.potrebne < stavKuDnu) priz.push("PO_TERMINE");
    if (z.prislub && z.potrebne && z.prislub > z.potrebne) priz.push("RIZIKO_SKLZU");
    if (akt && !z.prislub) priz.push("BEZ_PRISLUBU");
    // blokuje: aktívna, naviazaný míľnik nie je hotový a závislosť je stavom
    // „Blokuje“ alebo príde (prísľub, inak potreba) až po termíne míľnika
    if (akt && milniky.some(mi => mi.pct < 100 && (z.stavKluc === "blokuje" || (kedy && mi.finish && kedy > mi.finish)))) priz.push("BLOKUJE_MILNIK");
    if (!(z.vazba || []).length && !(z.issue || []).length) priz.push("BEZ_VAZBY");
    if (osirele.length) priz.push("OSIRELA_VAZBA");
    const zleIssue = (z.issue || []).filter(i => !issueIds.has(repNorm(i)));
    return Object.assign({}, z, { priznaky: priz, milniky, osireleVazby: osirele, neznameIssue: zleIssue,
      dniDoPotreby: z.potrebne && stavKuDnu ? repDni(stavKuDnu, z.potrebne) : null });
  });
  const akt = vysl.filter(v => v.aktivny !== false);
  // odkazy DEP-nnn z Issue Logu, ktoré v logu nie sú
  const depIds = new Set(vysl.map(v => v.id));
  const osireleZIssue = [];
  for (const i of issueRiadky || []) for (const d of i.zavislosti || []) { const k = repDepKanon(d); if (/^DEP-/.test(k) && !depIds.has(k)) osireleZIssue.push({ issue: i.id, dep: k }); }
  return { zavislosti: vysl, kpi: { aktivne: akt.length, blokujuce: akt.filter(v => v.priznaky.includes("BLOKUJE_MILNIK")).length,
    poTermine: akt.filter(v => v.priznaky.includes("PO_TERMINE")).length, bezPrislubu: akt.filter(v => v.priznaky.includes("BEZ_PRISLUBU")).length },
    osireleZIssue };
}

// ── 10. Témy (§9.6): sady tokenov; layout ich len číta ──────────
// Prevzaté z generátora 4.0 (palety), téma „sp“ sa v kóde volá podľa
// vzhľadu — meno klienta ani logo v kóde nie sú (D10, D12).
const REP_TEMA_ZAKLAD = {
  bg: "FFFFFF", text: "2C2C2A", textSec: "5F5E5A", textTer: "888780", border: "D3D1C7", bgSec: "F1EFE8",
  panel: "F1EFE8", card: "FFFFFF", cardBorder: "D3D1C7", rowTint: "FAF9F5", tableHead: "F1EFE8", tableHeadText: "5F5E5A",
  green: "1D9E75", greenLt: "C0DD97", blue: "378ADD", blueLt: "B5D4F4", amber: "BA7517", amberLt: "FAC775",
  red: "E24B4A", redLt: "F7C1C1", redBg: "FCEBEB", redDark: "791F1F", white: "FFFFFF", conn: "9C9A92",
  accent: "0C447C", accent2: "378ADD", band: null, banner: null, headText: "FFFFFF", titleAccent: false,
  kpiBar: false, cardTop: false, rounded: false, leftRail: null, font: "Calibri" };
const REP_TEMY = {
  clean: { nazov: "Čistá" },
  subtle: { nazov: "Jemná grafika", band: { color: "0C447C", accent: "378ADD" }, titleAccent: true, kpiBar: true, cardTop: true },
  corporate: { nazov: "Korporátna (farebná hlavička)", banner: { color: "0C447C" }, kpiBar: true, cardTop: true,
    panel: "EDF2F9", tableHead: "0C447C", tableHeadText: "FFFFFF", accent: "0C447C", accent2: "2C7BE5", border: "C9D4E2" },
  institucionalna: { nazov: "Inštitucionálna (modrá + červená, Arial)", banner: { color: "014584" }, kpiBar: true, cardTop: true,
    panel: "E7E7E8", card: "FFFFFF", cardBorder: "D9D9DA", rowTint: "F2F2F3", bgSec: "E7E7E8", border: "D9D9DA",
    tableHead: "014584", tableHeadText: "FFFFFF", text: "1A1A1A", textSec: "4A4A4A", textTer: "7A7A7A",
    accent: "EC1B23", accent2: "014584", red: "EC1B23", font: "Arial" },
  dark: { nazov: "Tmavá", bg: "1F232B", text: "F3F3F0", textSec: "BFC2CA", textTer: "8B8F99", border: "3A404B", bgSec: "2A2F39",
    panel: "2A2F39", card: "2A2F39", cardBorder: "3A404B", rowTint: "262B34", tableHead: "2A2F39", tableHeadText: "BFC2CA",
    conn: "6B7280", band: { color: "3D7DFF", accent: "7FB0FF" }, titleAccent: true, kpiBar: true, cardTop: true,
    green: "35C28E", greenLt: "1E4D3E", blue: "4C8DFF", blueLt: "1E3A5C", amber: "E2A33C", amberLt: "4A3A1C",
    red: "F2685F", redLt: "4A2420", redBg: "332323", redDark: "F2A6A0", accent: "4C8DFF", accent2: "7FB0FF" },
  soft: { nazov: "Kartová (mäkká)", bg: "F7F5EF", panel: "FFFFFF", card: "FFFFFF", cardBorder: "E6E2D6", rowTint: "F2EFE6",
    tableHead: "EDE9DE", border: "E0DCCF", rounded: true, titleAccent: true, kpiBar: true, cardTop: true,
    accent: "1F7A6B", accent2: "2FA58F", band: { color: "1F7A6B", accent: "2FA58F" } },
  midnight: { nazov: "Polnočná (modrá + zlatá)", bg: "10203A", text: "F4F1E9", textSec: "C3C8D4", textTer: "8893A6", border: "2A3A57",
    bgSec: "1A2C49", panel: "17273F", card: "17273F", cardBorder: "2A3A57", rowTint: "15243B", tableHead: "17273F", tableHeadText: "D9B36A",
    conn: "5E6B82", band: { color: "D9B36A", accent: "B6924E" }, titleAccent: true, kpiBar: true, cardTop: true,
    green: "4FC59A", greenLt: "18402F", blue: "5B9BE8", blueLt: "17314F", amber: "E0B05A", amberLt: "3E3119",
    red: "EC7368", redLt: "45211E", redBg: "2E1C1A", redDark: "F0AFA8", accent: "D9B36A", accent2: "B6924E", rounded: true },
  editorial: { nazov: "Editorial (bočná lišta)", bg: "FCFBF8", text: "24201B", textSec: "5C564C", textTer: "928B7E", border: "E2DCCF",
    bgSec: "F2EEE4", panel: "F4F0E7", card: "FFFFFF", cardBorder: "E2DCCF", rowTint: "F7F3EA", tableHead: "2B2620", tableHeadText: "F7F1E4",
    titleAccent: true, kpiBar: true, cardTop: true, leftRail: "C7613A", green: "4E8E5B", greenLt: "D7E6C8", blue: "3E7CB1",
    blueLt: "CBDDEE", amber: "C7613A", amberLt: "F3D6BE", red: "B23A2E", redLt: "F2C9C2", redBg: "F7E7E2", redDark: "7A241B",
    accent: "C7613A", accent2: "2B2620" } };
function repTema(kluc, tokeny){
  const k = kluc === "sp" ? "institucionalna" : kluc;              // profil z generátora 4.0
  return Object.assign({}, REP_TEMA_ZAKLAD, REP_TEMY[k] || REP_TEMY.clean, tokeny || {});
}
function repFarbaStavu(pct, farby, T){
  const f = farby || { zelena: 70, modra: 40, jantarova: 10 };
  return pct >= f.zelena ? T.green : pct >= f.modra ? T.blue : pct >= f.jantarova ? T.amber : T.red;
}

// ── 11. Meranie textu (§9.1): jedno pravidlo pre náhľad, PPTX aj PDF ─
// Šírky znakov v em pre Calibri/Carlito (Arial je o ~7 % širší).
function repSirkaZnaku(c){
  if (c === " ") return 0.226;
  if ("il.,:;|!'ľĺíIj()[]·".indexOf(c) >= 0) return 0.25;
  if ("frtťJ-/".indexOf(c) >= 0) return 0.34;
  if ("0123456789".indexOf(c) >= 0) return 0.507;
  if ("mwMW%@".indexOf(c) >= 0) return 0.8;
  if ((c >= "A" && c <= "Z") || "ÁČĎÉÍĽĹŇÓÔŔŠŤÚÝŽÄ".indexOf(c) >= 0) return 0.6;
  if ("→←↑↓⚠✓◆○□◇▾".indexOf(c) >= 0) return 0.8;
  return 0.48;
}
function repSirkaTextu(t, pt, bold, font){
  let s = 0; for (const c of String(t == null ? "" : t)) s += repSirkaZnaku(c);
  return s * pt / 72 * (bold ? 1.06 : 1) * (font === "Arial" ? 1.07 : 1);
}
function repSkrat(t, maxW, pt, bold, font){
  t = String(t == null ? "" : t);
  if (repSirkaTextu(t, pt, bold, font) <= maxW) return t;
  let a = 0, b = t.length;
  while (a < b) { const m = Math.ceil((a + b) / 2); if (repSirkaTextu(t.slice(0, m) + "…", pt, bold, font) <= maxW) a = m; else b = m - 1; }
  return a > 0 ? t.slice(0, a).trimEnd() + "…" : "…";
}
function repZalom(t, maxW, pt, bold, font, maxRiadkov){
  const slova = String(t == null ? "" : t).split(/\s+/).filter(Boolean), riadky = [];
  let r = "";
  for (const s of slova) {
    const skus = r ? r + " " + s : s;
    if (repSirkaTextu(skus, pt, bold, font) <= maxW || !r) r = skus; else { riadky.push(r); r = s; }
  }
  if (r) riadky.push(r);
  if (maxRiadkov && riadky.length > maxRiadkov) { const z = riadky.slice(0, maxRiadkov); z[maxRiadkov - 1] = repSkrat(riadky.slice(maxRiadkov - 1).join(" "), maxW, pt, bold, font); return z.map(x => repSkrat(x, maxW, pt, bold, font)); }
  return riadky.map(x => repSkrat(x, maxW, pt, bold, font));
}

// ── 12. View-model (§9.1): VŠETKY snímky vrátane výberu ─────────
// Výber je súčasť view-modelu — žiadny zapisovač si nevyberá sám (§3.4).
const REP_KPI_KATALOG = {
  postupProgramu: "Postup programu", postupSkupiny: "Postup skupiny", postupOblasti: "Postup oblasti",
  oneskoreneOblasti: "Oneskorené oblasti", nasadene: "Nasadené", dokoncene: "Dokončené",
  pomalyPostup: "Pomalý postup", pocetOblasti: "Počet oblastí", dniDoKonca: "Dní do konca", datumKonca: "Cieľový termín" };

function repKpiHodnota(k, model, profil, stat){
  if (k.typ === "stat") return repStatKpi(k, stat);
  const posl = profil.fazy.length ? profil.fazy[profil.fazy.length - 1].kluc : "";
  const z = { typ: k.typ, popis: k.popis || REP_KPI_KATALOG[k.typ] || k.typ, hodnota: "—", sub: "", pct: null, akcent: "blue" };
  if (k.typ === "postupProgramu") { z.pct = model.program.pct; z.hodnota = z.pct + " %"; z.sub = model.program.metoda.split(" (")[0]; }
  else if (k.typ === "postupSkupiny") { const s = model.skupiny.find(x => x.kluc === k.skupina); z.pct = s ? s.pct : null; z.hodnota = z.pct == null ? "—" : z.pct + " %"; z.sub = s ? "priemer " + s.pocet + " oblastí" : "skupina sa nenašla"; }
  else if (k.typ === "postupOblasti") { const d = model.drahy.find(x => x.kluc === k.oblast); z.pct = d && !d.chyba ? d.pct : null; z.hodnota = z.pct == null ? "—" : z.pct + " %"; z.sub = d ? d.pctMetoda || "" : "oblasť sa nenašla"; }
  else if (k.typ === "oneskoreneOblasti") { z.hodnota = String(model.pocty.oneskorene); z.sub = "s oneskoreným míľnikom"; z.akcent = model.pocty.oneskorene ? "red" : "green"; }
  else if (k.typ === "nasadene") { z.hodnota = model.pocty.nasadene + " / " + model.pocty.drahy; z.sub = "oblastí s " + posl + " hotovým"; z.akcent = "green"; }
  else if (k.typ === "dokoncene") { z.hodnota = String(model.pocty.hotove); z.sub = "oblastí na 100 %"; z.akcent = "green"; }
  else if (k.typ === "pomalyPostup") { z.hodnota = String(model.pocty.pomale); z.sub = "oblastí pod " + model.pocty.prahPomaly + " %"; z.akcent = model.pocty.pomale ? "amber" : "green"; }
  else if (k.typ === "pocetOblasti") { z.hodnota = String(model.pocty.drahy); z.sub = "sledovaných oblastí"; z.akcent = "textSec"; }
  else if (k.typ === "dniDoKonca") { z.hodnota = model.dniDoKonca == null ? "—" : String(model.dniDoKonca); z.sub = model.cielovyTermin ? "cieľ " + repDMR(model.cielovyTermin) : "cieľový termín chýba"; z.akcent = "textSec"; }
  else if (k.typ === "datumKonca") { z.hodnota = model.cielovyTermin ? repDM(model.cielovyTermin) : "—"; z.sub = model.cielovyTermin ? model.cielovyTermin.slice(0, 4) : ""; z.akcent = "textSec"; }
  return z;
}

function repAutoPoznamka(d, fazy){
  for (const f of fazy) { const r = d.fazy[f.kluc]; if (r && r.oneskorene) return { text: f.kluc + " oneskorené (" + repDM(r.datum) + ")", zdroj: "auto" }; }
  const vsetky = fazy.map(f => d.fazy[f.kluc]).filter(Boolean);
  if (vsetky.length && vsetky.every(r => r.hotove)) return { text: "Dokončené", zdroj: "auto" };
  for (const f of fazy) { const r = d.fazy[f.kluc]; if (r && !r.hotove) return { text: "→ " + f.kluc + " " + repDM(r.datum), zdroj: "auto" }; }
  return { text: "", zdroj: "auto" };
}

function repNaratiV(model, profil){
  const posl = profil.fazy.length ? profil.fazy[profil.fazy.length - 1].kluc : "poslednej fáze";
  const p = model.pocty;
  let t = "K " + repDMR(model.stavKuDnu) + " je postup programu " + model.program.pct + " %. Z " + p.drahy + " sledovaných oblastí sú " +
    p.nasadene + " nasadené v " + posl + " a " + p.hotove + " dokončené (100 %). ";
  t += p.oneskorene ? (p.oneskorene === 1 ? "1 oblasť má oneskorený míľnik." : p.oneskorene + " oblastí má oneskorený míľnik.") : "Žiadna oblasť nemá oneskorený míľnik.";
  if (model.dniDoKonca != null) t += model.dniDoKonca >= 0 ? " Do cieľového termínu (" + repDMR(model.cielovyTermin) + ") zostáva " + model.dniDoKonca + " dní." : " Cieľový termín (" + repDMR(model.cielovyTermin) + ") uplynul pred " + (-model.dniDoKonca) + " dňami.";
  return t;
}

function repView(model, kontext){
  const p = kontext.profil, c = kontext.cyklus || {}, us = c.usudok || {}, vy = c.vyber || {};
  const fazy = p.fazy || [];
  const skryte = new Set(vy.skryteOblasti || []);
  const drahy = model.drahy.filter(d => !d.chyba && !skryte.has(d.kluc));
  const skupinyMena = {}; for (const s of p.skupiny || []) skupinyMena[s.kluc] = s.nazov;
  const poznamky = us.poznamky || {};
  const drahaView = d => {
    const ruc = poznamky[d.kluc] != null && poznamky[d.kluc] !== "" ? { text: poznamky[d.kluc], zdroj: "rucne" } : d.poznamka ? { text: d.poznamka, zdroj: "profil" } : repAutoPoznamka(d, fazy);
    return { kluc: d.kluc, kratky: d.kratky, nazov: d.nazov, skupina: d.skupina, pct: d.pct, oneskorena: d.oneskorena, poznamka: ruc,
      fazy: fazy.map(f => { const r = d.fazy[f.kluc]; return { kluc: f.kluc, znacka: f.znacka, datum: r ? r.datum : null, hotove: !!(r && r.hotove), oneskorene: !!(r && r.oneskorene), kriticka: !!(r && r.kriticka) }; }) };
  };
  const snimky = [];
  const vybrane = k => !(vy.snimky && vy.snimky[k] === false);
  // 1. Prehľad + kritická cesta
  const kpiDef = (vy.kpi && vy.kpi.length ? vy.kpi : p.kpi || []).filter(k => k && k.zap !== false).slice(0, 6);
  snimky.push({ kluc: "prehlad", typ: "prehlad", nazov: "Prehľad a kritická cesta", zahrnuta: vybrane("prehlad"),
    kpi: kpiDef.map(k => repKpiHodnota(k, model, p, kontext.stat)),
    karty: (p.karty || []).filter(k => !skryte.has(k.oblast)).slice(0, 6).map(k => {
      const d = model.drahy.find(x => x.kluc === k.oblast);
      const pr = model.prierez[k.oblast];
      return { popis: k.popis || (d ? d.kratky : "?"), pct: d && !d.chyba ? d.pct : null, prierez: k.prierez && pr ? pr.pct : null, prierezPopis: (k.popis || (d ? d.kratky : "")) + " + prierez" };
    }),
    skupiny: (p.skupiny || []).map(s => ({ kluc: s.kluc, nazov: s.nazov, drahy: drahy.filter(d => d.skupina === s.kluc).map(drahaView) })).filter(s => s.drahy.length),
    os: repOs(model, p), fazy: fazy.map(f => ({ kluc: f.kluc, legenda: f.legenda, znacka: f.znacka })),
    maKriticke: drahy.some(d => fazy.some(f => d.fazy[f.kluc] && d.fazy[f.kluc].kriticka && !d.fazy[f.kluc].oneskorene)) });
  // 2. Exekutívny súhrn
  const pozornost = [];
  for (const d of drahy) {
    const posl = fazy[fazy.length - 1];
    const one = [...fazy].reverse().map(f => ({ f, r: d.fazy[f.kluc] })).find(x => x.r && x.r.oneskorene);
    if (!one) continue;
    pozornost.push({ kratky: d.kratky, dovod: one.f.kluc + (one.f === posl ? " termín prekročený (" : " oneskorené (") + repDM(one.r.datum) + ")",
      zavaznost: one.f === posl ? "vysoka" : "stredna", dni: one.r.dniPoTermine });
  }
  pozornost.sort((a, b) => (a.zavaznost === b.zavaznost ? 0 : a.zavaznost === "vysoka" ? -1 : 1) || b.dni - a.dni);
  snimky.push({ kluc: "exec", typ: "exec", nazov: "Exekutívny súhrn", zahrnuta: vybrane("exec"),
    kpi: ["postupProgramu", "nasadene", "dokoncene", "oneskoreneOblasti", "pomalyPostup", "dniDoKonca"].map(t => repKpiHodnota({ typ: t }, model, p)),
    naratiV: us.naratiV && us.naratiV.text ? us.naratiV.text : repNaratiV(model, p), naratiVZdroj: us.naratiV && us.naratiV.text ? (us.naratiV.zdroj || "rucne") : "auto",
    metoda: "Postup programu: " + model.program.metoda + ".", pozornost });
  // 2b. Zmeny od minula, podstatné zmeny a trend (R3a, §6.7) — z porovnania snímok plánu
  for (const z of repZmenySnimky(kontext, vybrane)) snimky.push(z);
  // 3. Najbližšie míľniky
  const tyzdne = (vy.najblizsieTyzdne || (p.metriky && p.metriky.oknoNajblizsieTyzdne) || 6);
  const doDna = repPlusDni(model.stavKuDnu, tyzdne * 7);
  const polozky = [];
  for (const d of drahy) for (const f of fazy) {
    const r = d.fazy[f.kluc]; if (!r) continue;
    for (const mi of r.milniky) if (mi.datum && mi.pct < 100 && mi.datum > model.stavKuDnu && mi.datum <= doDna)
      polozky.push({ datum: mi.datum, dni: repDni(model.stavKuDnu, mi.datum), kratky: d.kratky, faza: f.legenda || f.kluc, pct: mi.pct });
  }
  polozky.sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.kratky.localeCompare(b.kratky)));
  snimky.push({ kluc: "najblizsie", typ: "najblizsie", nazov: "Najbližšie míľniky (" + tyzdne + " týždňov)", zahrnuta: vybrane("najblizsie"), tyzdne, polozky });
  // 3a. Kritická cesta a rezerva (R13) — len keď plán nesie rezervu a niečo je kritické alebo blízko
  const KC = model.kriticka, kcPol = KC ? KC.polozky.filter(x => !skryte.has(x.oblastKluc)) : [];
  if (kcPol.length) snimky.push(repKritickaSnimka(KC, kcPol, vybrane));
  // 3b. Finančný report (R3a, D8) — len keď ho úsudok cyklu má
  const fin = repFinancie(us.financie);
  if (fin) snimky.push({ kluc: "financie", typ: "financie", nazov: "Finančný report", zahrnuta: vybrane("financie"), fin });
  // 3c. Detail oblastí po skupinách (R4, §9.2) — tabuľka s balíkmi alebo karty
  for (const z of repDetailSnimky(p, drahy, drahaView, vybrane, vy.detailTvar)) snimky.push(z);
  // 4. Detaily oneskorených oblastí
  const prah = (p.metriky && p.metriky.nizkyPostupUlohy) || 50;
  const skrytePod = vy.skrytePodsekcie || {};
  for (const d of drahy.filter(x => x.oneskorena)) {
    const odznaky = fazy.map(f => ({ f, r: d.fazy[f.kluc] })).filter(x => x.r && x.r.oneskorene).map(x => ({ legenda: x.f.legenda || x.f.kluc, kluc: x.f.kluc, datum: x.r.datum, pct: x.r.pct }));
    const sekcie = d.balicky.map(b => {
      // pod prahom = nehotová úloha pod prahom, ktorej termín už uplynul (meškajúca)
      const riadky = b.ulohy.map(u => ({ uid: u.uid, nazov: u.nazov, hlbka: u.uroven, pct: u.pct, finish: u.finish, milnik: u.milnik,
        podPrahom: u.pct < prah && !!u.finish && u.finish <= model.stavKuDnu }));
      const faz = fazy.some(f => b.fazy[f.kluc] && b.fazy[f.kluc].oneskorene);
      return { uid: b.uid, nazov: b.nazov, pct: b.pct, finish: b.finish, pocetPodPrahom: riadky.filter(r => r.podPrahom).length, oneskorena: faz,
        zahrnuta: !(skrytePod[d.kluc] || []).includes(b.uid), riadky };
    }).filter(s => s.oneskorena || s.pocetPodPrahom > 0).sort((a, b) => b.pocetPodPrahom - a.pocetPodPrahom || (a.oneskorena === b.oneskorena ? 0 : a.oneskorena ? -1 : 1));
    snimky.push({ kluc: "oneskorenie:" + d.kluc, typ: "oneskorenie", nazov: "Oneskorenie: " + d.kratky, zahrnuta: vybrane("oneskorenie:" + d.kluc),
      draha: { kluc: d.kluc, nazov: d.nazov, kratky: d.kratky, pct: d.pct, skupina: skupinyMena[d.skupina] || "" }, odznaky, sekcie, prah });
  }
  // Šablóna „analytický projekt“ (R15): strany roadmapy nahradia strany šablóny — plán
  // bez míľnikov by dal roadmapu bez obsahu. QA balík nižšie ostáva, ako je.
  if (kontext.an) { snimky.length = 0; for (const z of repAnSnimky(kontext.an, model, kontext, vybrane)) snimky.push(z); }
  for (const s of snimky) s.balik = "roadmapa";
  // Štatistiky (R18): vlastný balík (súbor Štatistiky); s príznakom vHlavnom idú aj na koniec hlavného reportu
  if (kontext.stat) for (const s of repStatSnimky(kontext.stat, us, vybrane, vy.statVHlavnom)) snimky.push(s);
  // QA report (R2): snímky dohľadu kvality idú do vlastného balíka (QA PPTX/PDF)
  if (kontext.qa) for (const s of repQaSnimky(kontext.qa, vybrane)) { s.balik = "qa"; snimky.push(s); }
  if (kontext.qa && kontext.zmenyRegistrov) snimky.push(Object.assign(repQaZmenyRegistrovSnimka(kontext.zmenyRegistrov, vybrane), { balik: "qa" }));
  // Diagnostika (R12): experimentálna — do výstupu len vtedy, keď ju QA zapne
  if (kontext.qa) {
    const D = repDiagnostika(model, p, { qa: kontext.qa, zmeny: kontext.zmeny, trend: kontext.trend, skryte: vy.skryteOblasti });
    for (const s of repDiagSnimky(D, k => !!(vy.snimky && vy.snimky[k] === true))) { s.balik = "qa"; snimky.push(s); }
  }
  return { nazov: p.nazov || "", kod: p.kod || "", stavKuDnu: model.stavKuDnu, cielovyTermin: model.cielovyTermin, pocetUloh: model.pocty.ulohy,
    farby: (p.metriky && p.metriky.farby) || null, snimky,
    manifest: snimky.map(s => ({ kluc: s.kluc, nazov: s.nazov, zahrnuta: s.zahrnuta, balik: s.balik })) };
}

// Os Ganttu: len zobrazenie (N7) — od mesiaca pred ~2,5 mesiacmi po cieľ.
function repOs(model, profil){
  if (profil.os && profil.os.od && profil.os.do) return { od: profil.os.od, do: profil.os.do };
  const od = repPlusDni(model.stavKuDnu, -75).slice(0, 8) + "01";
  let doD = repMax(model.cielovyTermin, repPlusDni(model.stavKuDnu, 90));
  for (const d of model.drahy) if (!d.chyba) for (const f of profil.fazy) { const r = d.fazy[f.kluc]; if (r && r.datum && r.datum > doD && repDni(model.stavKuDnu, r.datum) < 400) doD = r.datum; }
  const m = new Date(repMs(doD)); const koniec = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  return { od, do: repDni(od, koniec) > 730 ? repPlusDni(od, 730) : koniec };
}

// ── 13. Layout (§9.1): strany z primitív v palcoch; stránkuje sa TU ─
const REP_W = 13.333, REP_H = 7.5, REP_L = 0.4, REP_CW = REP_W - 2 * REP_L;
const REP_MESIACE = ["Jan", "Feb", "Mar", "Apr", "Máj", "Jún", "Júl", "Aug", "Sep", "Okt", "Nov", "Dec"];

function repLayout(view, temaKluc, tokeny, volby){
  const T = repTema(temaKluc, tokeny);
  volby = volby || {};
  const strany = [];
  for (const s of view.snimky) {
    if (volby.lenZahrnute !== false && !s.zahrnuta) continue;
    if (volby.balik && s.balik !== volby.balik && !(volby.balik === "roadmapa" && s.vHlavnom)) continue;
    const fn = REP_LAYOUTY[s.typ];
    if (!fn) continue;
    for (const st of fn(s, view, T)) strany.push(Object.assign({ kluc: s.kluc, typ: s.typ }, st));
  }
  const problemy = repOverLayout(strany);
  return { sirka: REP_W, vyska: REP_H, tema: temaKluc, font: T.font, bg: T.bg, strany, problemy };
}

// Kontrola rozloženia: nič mimo strany, žiadne NaN (PowerPoint by súbor neotvoril).
function repOverLayout(strany){
  const o = [];
  strany.forEach((st, i) => st.prvky.forEach((p, j) => {
    for (const k of ["x", "y", "w", "h", "x1", "y1", "x2", "y2", "pt", "cx", "cy", "r"].concat(p.t === "mark" ? ["s"] : [])) if (k in p && !Number.isFinite(p[k])) o.push("strana " + (i + 1) + ", prvok " + j + " (" + p.t + "): " + k + " = " + p[k]);
    if (p.t === "kolac" && (p.cx - p.r < -0.01 || p.cx + p.r > REP_W + 0.01 || p.cy - p.r < -0.01 || p.cy + p.r > REP_H + 0.01)) o.push("strana " + (i + 1) + ", prvok " + j + " (kolac) presahuje stranu");
    if ("x" in p && "w" in p && (p.x < -0.01 || p.x + p.w > REP_W + 0.01)) o.push("strana " + (i + 1) + ", prvok " + j + " (" + p.t + ") presahuje šírku strany");
    if ("y" in p && "h" in p && (p.y < -0.01 || p.y + p.h > REP_H + 0.01)) o.push("strana " + (i + 1) + ", prvok " + j + " (" + p.t + ") presahuje výšku strany");
  }));
  return o;
}

// Spoločné kúsky (jediné definície, §9.1)
function repPrvky(T){
  const P = [];
  const api = {
    prvky: P,
    rect: (x, y, w, h, o) => P.push(Object.assign({ t: "rect", x, y, w, h }, o)),
    text: (x, y, w, h, s, o) => P.push(Object.assign({ t: "text", x, y, w, h, s, pt: 10, color: T.text, align: "l", valign: "m", font: T.font }, o)),
    line: (x1, y1, x2, y2, o) => P.push(Object.assign({ t: "line", x1, y1, x2, y2, color: T.border, lw: 0.75 }, o)),
    mark: (tvar, x, y, s, o) => P.push(Object.assign({ t: "mark", tvar, x, y, s }, o)) };
  return api;
}

function repHlavicka(A, T, kicker, nadpis, vpravo, volby){
  volby = volby || {};
  if (T.leftRail) A.rect(0, 0, 0.16, REP_H, { fill: T.leftRail });
  if (volby.cervena) {
    A.rect(0, 0, REP_W, 1.1, { fill: T.red });
    A.text(REP_L, 0.18, 9, 0.24, String(kicker).toUpperCase(), { pt: 10, bold: true, color: T.white });
    A.text(REP_L, 0.44, 9.6, 0.5, repSkrat(nadpis, 9.6, 22, true, T.font), { pt: 22, bold: true, color: T.white });
    if (vpravo) A.text(9.6, 0.44, REP_W - 9.6 - REP_L + 0.15, 0.5, vpravo, { pt: 11, bold: true, color: T.white, align: "r" });
    return 1.25;
  }
  if (T.banner) {
    A.rect(0, 0, REP_W, 0.98, { fill: T.banner.color });
    A.text(REP_L, 0.16, 9, 0.24, String(kicker).toUpperCase(), { pt: 9, color: T.headText });
    A.text(REP_L, 0.4, 9.6, 0.46, repSkrat(nadpis, 9.6, 22, true, T.font), { pt: 22, bold: true, color: T.headText });
    if (vpravo) A.text(9.6, 0.4, REP_W - 9.6 - REP_L, 0.46, vpravo, { pt: 12, bold: true, color: T.headText, align: "r" });
    return 1.1;
  }
  if (T.band) { A.rect(0, 0, REP_W, 0.1, { fill: T.band.color }); A.rect(0, 0.1, REP_W, 0.022, { fill: T.band.accent }); }
  A.text(REP_L, 0.2, 9, 0.22, String(kicker).toUpperCase(), { pt: 9, color: T.textTer });
  A.text(REP_L, 0.42, 9.6, 0.42, repSkrat(nadpis, 9.6, 21, true, T.font), { pt: 21, bold: true, color: T.text });
  if (vpravo) A.text(9.6, 0.42, REP_W - 9.6 - REP_L, 0.42, vpravo, { pt: 13, bold: true, color: T.text, align: "r" });
  A.line(REP_L, 0.94, REP_W - REP_L, 0.94, { color: T.border, lw: 0.75 });
  if (T.titleAccent) A.rect(REP_L, 0.925, 1.7, 0.03, { fill: T.accent });
  return 1.05;
}

function repDlazdice(A, T, kpi, y, h, farby){
  const n = Math.max(1, kpi.length), medzera = 0.17;
  const w = (REP_CW - (n - 1) * medzera) / n;
  const ptH = n <= 4 ? 24 : n === 5 ? 21 : 19;
  kpi.forEach((k, i) => {
    const x = REP_L + i * (w + medzera);
    const ak = k.farba ? k.farba : k.akcent === "red" ? T.red : k.akcent === "green" ? T.green : k.akcent === "amber" ? T.amber : k.akcent === "textSec" ? T.textSec : (k.pct != null ? repFarbaStavu(k.pct, farby, T) : T.blue);
    A.rect(x, y, w, h, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
    A.rect(x, y, 0.06, h, { fill: ak });
    // zmena oproti minulému reportu (štatistiky, R18 etapa 2): vpravo hore, popis sa o ňu skráti
    const zw = k.zmena ? Math.min((w - 0.25) * 0.55, repSirkaTextu(k.zmena, 9, true, T.font) + 0.06) : 0;
    A.text(x + 0.17, y + 0.07, w - 0.25 - zw, 0.22, repSkrat(k.popis, w - 0.25 - zw, 10, false, T.font), { pt: 10, color: T.textSec });
    if (k.zmena) A.text(x + w - 0.08 - zw, y + 0.08, zw, 0.2, repSkrat(k.zmena, zw, 9, true, T.font), { pt: 9, bold: true, color: T.textSec, align: "r" });
    A.text(x + 0.17, y + 0.28, w - 0.25, 0.36, repSkrat(k.hodnota, w - 0.25, ptH, true, T.font), { pt: ptH, bold: true, color: T.text });
    if (T.kpiBar && k.pct != null) {
      A.rect(x + 0.17, y + h - 0.13, w - 0.34, 0.05, { fill: T.border });
      A.rect(x + 0.17, y + h - 0.13, Math.max(0.01, (w - 0.34) * Math.min(100, k.pct) / 100), 0.05, { fill: ak });
    } else if (k.sub) A.text(x + 0.17, y + h - 0.2, w - 0.25, 0.15, repSkrat(k.sub, w - 0.25, 8, false, T.font), { pt: 8, color: T.textTer });
  });
}

function repZnacka(A, T, f, x, y, s){
  const tvar = f.znacka || "kruh";
  if (f.hotove) A.mark(tvar, x, y, s, { fill: T.green, line: T.green, lw: 1 });
  else if (f.oneskorene) A.mark(tvar, x, y, s, { fill: T.bg, line: T.red, lw: 1.5 });
  else if (f.kriticka) A.mark(tvar, x, y, s, { fill: T.bg, line: T.amber, lw: 1.75 });       // R13: na kritickej ceste
  else A.mark(tvar, x, y, s, { fill: T.bg, line: T.accent2, lw: 1.25 });
}

function repLegenda(A, T, fazy, y, farby, zdroj, kriticke){
  let x = REP_L;
  A.text(x, y, 0.8, 0.2, "Míľniky:", { pt: 9, bold: true, color: T.text }); x += 0.8;
  for (const f of fazy) {
    A.mark(f.znacka || "kruh", x + 0.07, y + 0.1, 0.12, { fill: T.textSec, line: T.textSec, lw: 1 });
    const t = f.legenda || f.kluc, w = repSirkaTextu(t, 9, false, T.font) + 0.1;
    A.text(x + 0.2, y, w, 0.2, t, { pt: 9, color: T.textSec }); x += 0.3 + w;
  }
  A.mark("kruh", x + 0.07, y + 0.1, 0.12, { fill: T.textSec, line: T.textSec, lw: 1 }); A.text(x + 0.2, y, 0.55, 0.2, "hotové", { pt: 9, color: T.textSec }); x += 0.8;
  A.mark("kruh", x + 0.07, y + 0.1, 0.12, { fill: T.bg, line: T.textSec, lw: 1 }); A.text(x + 0.2, y, 0.75, 0.2, "plánované", { pt: 9, color: T.textSec }); x += 1.0;
  A.mark("kruh", x + 0.07, y + 0.1, 0.12, { fill: T.bg, line: T.red, lw: 1.5 }); A.text(x + 0.2, y, 0.95, 0.2, "po termíne", { pt: 9, color: T.textSec }); x += 1.2;
  if (kriticke) { A.mark("kruh", x + 0.07, y + 0.1, 0.12, { fill: T.bg, line: T.amber, lw: 1.75 }); A.text(x + 0.2, y, 0.95, 0.2, "kritická cesta", { pt: 9, color: T.textSec }); x += 1.25; }
  const f = farby || { zelena: 70, modra: 40, jantarova: 10 };
  for (const [c, t] of [[T.green, "≥" + f.zelena + " %"], [T.blue, f.modra + "–" + (f.zelena - 1) + " %"], [T.amber, f.jantarova + "–" + (f.modra - 1) + " %"], [T.red, "<" + f.jantarova + " %"]]) {
    if (x > REP_W - REP_L - 0.85) break;          // zdroj je o riadok nižšie — farby smú po okraj (R13: inak ich vytlačila „kritická cesta“)
    A.rect(x, y + 0.05, 0.18, 0.1, { fill: c }); A.text(x + 0.23, y, 0.6, 0.2, t, { pt: 8, color: T.textSec }); x += 0.85;
  }
  if (zdroj) A.text(REP_W - REP_L - 3, y + 0.2, 3, 0.18, zdroj, { pt: 7.5, italic: true, color: T.textTer, align: "r" });
}

const REP_LAYOUTY = {
  prehlad(s, view, T){
    const strany = [];
    const vpravo = "Stav ku dňu " + repDMR(view.stavKuDnu);
    // riadky Ganttu (skupina = riadok nadpisu)
    const riadky = [];
    for (const g of s.skupiny) { riadky.push({ skupina: g.nazov }); for (const d of g.drahy) riadky.push({ draha: d }); }
    const zdroj = "Zdroj: MS Project · " + view.pocetUloh + " úloh";
    let i = 0, prva = true;
    while (prva || i < riadky.length) {
      const A = repPrvky(T);
      let y = repHlavicka(A, T, prva ? "Roadmapa programu" : "Kritická cesta — pokračovanie", view.nazov || "Stav programu", vpravo);
      if (prva) {
        if (s.kpi.length) { repDlazdice(A, T, s.kpi, y, 0.78, view.farby); y += 0.78 + 0.14; }
        if (s.karty.length) {
          const n = s.karty.length, med = 0.17, w = (REP_CW - (n - 1) * med) / n;
          const sPrierezom = s.karty.some(k => k.prierez != null), h = sPrierezom ? 0.98 : 0.78;
          s.karty.forEach((k, j) => {
            const x = REP_L + j * (w + med);
            A.rect(x, y, w, h, { fill: T.card, line: T.cardBorder, lw: 0.75, r: T.rounded ? 0.08 : 0 });
            if (T.cardTop) A.rect(x, y, w, 0.05, { fill: T.accent2 });
            A.text(x + 0.15, y + 0.08, w - 0.3, 0.22, repSkrat(k.popis, w - 0.3, 11, true, T.font), { pt: 11, bold: true });
            A.text(x + 0.15, y + 0.3, w - 0.3, 0.3, k.pct == null ? "—" : k.pct + " %", { pt: 18, bold: true });
            if (k.pct != null) { A.rect(x + 0.15, y + 0.63, w - 0.3, 0.06, { fill: T.bgSec }); A.rect(x + 0.15, y + 0.63, Math.max(0.01, (w - 0.3) * Math.min(100, k.pct) / 100), 0.06, { fill: repFarbaStavu(k.pct, view.farby, T) }); }
            if (k.prierez != null) A.text(x + 0.15, y + 0.74, w - 0.3, 0.2, repSkrat(k.prierezPopis + ": " + k.prierez + " %", w - 0.3, 9, true, T.font), { pt: 9, bold: true, color: repFarbaStavu(k.prierez, view.farby, T) });
          });
          y += h + 0.14;                                   // nadpis kritickej cesty až POD kartami (prekryv v 4.0)
        }
      }
      const kluce = s.fazy.map(f => f.kluc).join(" → ");
      A.text(REP_L, y, REP_CW, 0.22, "KRITICKÁ CESTA · MÍĽNIKY " + kluce + " PO OBLASTIACH", { pt: 9, bold: true, color: T.textSec });
      y += 0.26;
      // os
      const x0 = REP_L + 3.12, x1 = REP_W - REP_L - 0.05, os = s.os;
      const dniOs = Math.max(1, repDni(os.od, os.do));
      const xOf = d => x0 + (x1 - x0) * Math.max(0, Math.min(1, repDni(os.od, d) / dniOs));
      const vOkne = d => d && d >= os.od && d <= os.do;
      const hMes = 0.2;
      const dnesT = "DNES " + repDM(view.stavKuDnu), dnesW = repSirkaTextu(dnesT, 7.5, true, T.font) + 0.12;
      const dnesX = vOkne(view.stavKuDnu) ? Math.min(x1 - dnesW, Math.max(x0, xOf(view.stavKuDnu) - dnesW / 2)) : -10;
      for (let m = os.od; m <= os.do;) {
        const dt = new Date(repMs(m)); const dalsi = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
        const xa = xOf(m), xb = xOf(repMin(dalsi, os.do));
        const mW = repSirkaTextu(REP_MESIACE[dt.getUTCMonth()], 8, false, T.font), mX = (xa + xb) / 2 - mW / 2;
        if (xb - xa > 0.35 && (mX + mW < dnesX - 0.04 || mX > dnesX + dnesW + 0.04)) A.text(xa, y, xb - xa, hMes, REP_MESIACE[dt.getUTCMonth()], { pt: 8, color: T.textTer, align: "c" });
        m = dalsi;
      }
      const yRad = y + hMes + 0.04, yKon = 6.78;
      // stránkovanie: koľko riadkov sa zmestí pri minimálnej výške 0,17
      const zostava = riadky.length - i;
      const minH = 0.17, maxH = 0.3;
      const kapacita = Math.max(1, Math.floor((yKon - yRad) / minH));
      const naStranu = Math.min(zostava, kapacita);
      const rh = Math.max(minH, Math.min(maxH, (yKon - yRad) / Math.max(1, naStranu)));
      // mriežka mesiacov a čiary DNES / KONIEC
      for (let m = os.od; m <= os.do;) {
        const dt = new Date(repMs(m)); const dalsi = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
        if (m > os.od) A.line(xOf(m), yRad, xOf(m), yRad + naStranu * rh, { color: T.border, lw: 0.5 });
        m = dalsi;
      }
      for (let k = 0; k < naStranu; k++) {
        const r = riadky[i + k], yy = yRad + k * rh;
        if (r.skupina) { A.text(REP_L, yy, 2.9, rh, repSkrat(r.skupina, 2.9, 8, true, T.font), { pt: 8, bold: true, color: T.textTer }); A.line(REP_L, yy + 0.01, x1, yy + 0.01, { color: T.border, lw: 0.5 }); continue; }
        const d = r.draha, ym = yy + rh / 2, pt = rh >= 0.22 ? 10 : 9;
        A.text(REP_L, yy, 2.4, rh, repSkrat(d.kratky, 2.4, pt, true, T.font), { pt, bold: true });
        A.text(REP_L + 2.4, yy, 0.5, rh, d.pct + " %", { pt: pt - 1, bold: true, color: repFarbaStavu(d.pct, view.farby, T), align: "r" });
        const body = d.fazy.filter(f => vOkne(f.datum)).map(f => ({ f, x: xOf(f.datum) }));
        if (body.length > 1) { const xs = body.map(b => b.x); A.line(Math.min(...xs), ym, Math.max(...xs), ym, { color: T.conn, lw: 1 }); }
        const sz = Math.min(0.14, rh * 0.62);
        for (const b of body) repZnacka(A, T, b.f, b.x, ym, sz);
        let xKoniec = body.length ? Math.max(...body.map(b => b.x)) + sz / 2 + 0.04 : x0;
        const posl = d.fazy[d.fazy.length - 1];
        if (posl && vOkne(posl.datum)) {
          const t = posl.hotove ? "✓" : repDM(posl.datum) + (posl.oneskorene ? " ⚠" : "");
          const w = repSirkaTextu(t, 7.5, posl.oneskorene, T.font) + 0.05;
          if (xKoniec + w <= x1) { A.text(xKoniec, yy, w, rh, t, { pt: 7.5, bold: posl.oneskorene, color: posl.oneskorene ? T.red : T.textSec }); xKoniec += w + 0.1; }
        }
        const pz = d.poznamka && d.poznamka.text;
        if (pz) {
          const xPz = vOkne(view.cielovyTermin) && xOf(view.cielovyTermin) > xKoniec + 0.9 ? Math.min(x1, xOf(view.cielovyTermin) - 0.08) : x1;
          const volne = xPz - Math.max(xKoniec, x0 + 0.1);
          const wPz = Math.min(volne, repSirkaTextu(pz, 7.5, false, T.font) + 0.05);
          if (wPz >= 0.8) A.text(xPz - wPz, yy, wPz, rh, repSkrat(pz, wPz, 7.5, false, T.font), { pt: 7.5, italic: true, color: T.textTer, align: "r" });
        }
      }
      const yS = Math.max(yRad, Math.min(yKon, yRad + naStranu * rh));
      if (vOkne(view.stavKuDnu)) {
        const xd = xOf(view.stavKuDnu);
        A.line(xd, yRad - 0.02, xd, yS, { color: T.red, lw: 1.25, dash: true });
        A.rect(dnesX, y - 0.02, dnesW, 0.19, { fill: T.red });
        A.text(dnesX, y - 0.02, dnesW, 0.19, dnesT, { pt: 7.5, bold: true, color: T.white, align: "c" });
      }
      if (vOkne(view.cielovyTermin)) {
        const xc = xOf(view.cielovyTermin);
        A.line(xc, yRad - 0.02, xc, yS, { color: T.textTer, lw: 1, dash: true });
        A.text(Math.min(x1 - 0.6, xc - 0.3), yS + 0.01, 0.6, 0.16, "KONIEC", { pt: 7, bold: true, color: T.textTer, align: "c" });
      }
      repLegenda(A, T, s.fazy, 6.9, view.farby, zdroj, s.maKriticke);
      strany.push({ prvky: A.prvky, nadpis: prva ? "Prehľad a kritická cesta" : "Kritická cesta — pokračovanie" });
      i += naStranu; prva = false;
      if (strany.length > 20) break;
    }
    return strany;
  },

  exec(s, view, T){
    const A = repPrvky(T);
    let y = repHlavicka(A, T, "Exekutívny súhrn", "Kde sme a čo vyžaduje pozornosť", "Stav " + repDMR(view.stavKuDnu));
    repDlazdice(A, T, s.kpi, y, 0.85, view.farby); y += 0.85 + 0.3;
    const wL = 6.55;
    A.text(REP_L, y, wL, 0.24, "SÚHRN", { pt: 10, bold: true, color: T.textSec });
    A.text(REP_L + wL + 0.3, y, REP_CW - wL - 0.3, 0.24, "VYŽADUJE POZORNOSŤ", { pt: 10, bold: true, color: T.textSec });
    y += 0.3;
    const hP = 6.85 - y;
    A.rect(REP_L, y, wL, hP, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
    const riadky = repZalom(s.naratiV, wL - 0.5, 13, false, T.font, Math.floor((hP - 0.6) / (13 * 1.25 / 72)));
    A.text(REP_L + 0.25, y + 0.2, wL - 0.5, riadky.length * 13 * 1.25 / 72 + 0.05, riadky, { pt: 13, valign: "t", lh: 1.25 });
    A.text(REP_L + 0.25, y + hP - 0.32, wL - 0.5, 0.22, repSkrat(s.metoda, wL - 0.5, 8, false, T.font), { pt: 8, italic: true, color: T.textTer });
    const xR = REP_L + wL + 0.3, wR = REP_CW - wL - 0.3, rh = 0.38;
    const kolko = Math.min(s.pozornost.length, Math.floor(hP / rh));
    if (!s.pozornost.length) A.text(xR, y, wR, 0.3, s.prazdne || "Žiadna oblasť nemá oneskorený míľnik.", { pt: 11, color: T.textSec });
    for (let k = 0; k < kolko; k++) {
      const p = s.pozornost[k], yy = y + k * rh, c = p.zavaznost === "vysoka" ? T.red : T.amber;
      A.rect(xR, yy + 0.02, 0.07, rh - 0.06, { fill: c });
      A.text(xR + 0.2, yy, wR * 0.45, rh, repSkrat(p.kratky, wR * 0.45, 11, true, T.font), { pt: 11, bold: true });
      A.text(xR + wR * 0.45, yy, wR * 0.55, rh, repSkrat(p.dovod, wR * 0.55, 10, false, T.font), { pt: 10, color: c, align: "r" });
    }
    if (s.pozornost.length > kolko) A.text(xR, y + kolko * rh, wR, 0.22, "+ " + (s.pozornost.length - kolko) + " ďalších", { pt: 9, italic: true, color: T.textTer });
    A.text(REP_W - REP_L - 6, 6.95, 6, 0.18, s.zdroj || ("Zdroj: MS Project · stav " + repDMR(view.stavKuDnu)), { pt: 7.5, italic: true, color: T.textTer, align: "r" });
    return [{ prvky: A.prvky, nadpis: "Exekutívny súhrn" }];
  },

  najblizsie(s, view, T){
    const A = repPrvky(T);
    let y = repHlavicka(A, T, "Najbližšie míľniky", "Čo nás čaká v najbližších " + s.tyzdne + " týždňoch", "Stav " + repDMR(view.stavKuDnu));
    y += 0.1;
    const skup = [["Do 7 dní", 0, 7], ["1–2 týždne", 8, 14], ["2–4 týždne", 15, 28], ["Neskôr", 29, 10000]];
    const stlpce = [REP_L, REP_L + REP_CW / 2 + 0.15], wS = REP_CW / 2 - 0.15, rh = 0.25;
    let st = 0, yy = y, kolko = 0;
    const maxY = 6.95;
    if (!s.polozky.length) A.text(REP_L, y, REP_CW, 0.3, "V tomto období nie je naplánovaný žiadny nehotový míľnik.", { pt: 12, color: T.textSec });
    outer: for (const [nazov, od, po] of skup) {
      const pol = s.polozky.filter(p => p.dni >= od && p.dni <= po);
      if (!pol.length) continue;
      if (yy + 0.3 + rh > maxY) { if (++st > 1) break; yy = y; }
      A.text(stlpce[st], yy, wS, 0.26, nazov.toUpperCase() + " · " + pol.length, { pt: 9, bold: true, color: T.textSec });
      A.line(stlpce[st], yy + 0.27, stlpce[st] + wS, yy + 0.27, { color: T.border, lw: 0.5 });
      yy += 0.32;
      for (const p of pol) {
        if (yy + rh > maxY) { if (++st > 1) break outer; yy = y; }
        const x = stlpce[st];
        A.text(x, yy, 0.75, rh, repDM(p.datum), { pt: 10, bold: true, color: p.dni <= 7 ? T.red : T.text });
        A.text(x + 0.78, yy, 1.9, rh, repSkrat(p.kratky, 1.9, 10, true, T.font), { pt: 10, bold: true });
        A.text(x + 2.72, yy, wS - 3.4, rh, repSkrat(p.faza, wS - 3.4, 9, false, T.font), { pt: 9, color: T.textSec });
        A.text(x + wS - 0.6, yy, 0.6, rh, p.pct + " %", { pt: 9, color: T.textTer, align: "r" });
        yy += rh; kolko++;
      }
      yy += 0.12;
    }
    if (kolko < s.polozky.length) A.text(REP_L, 7.0, REP_CW, 0.2, "+ " + (s.polozky.length - kolko) + " ďalších míľnikov sa nezmestilo", { pt: 8, italic: true, color: T.textTer });
    return [{ prvky: A.prvky, nadpis: s.nazov }];
  },

  oneskorenie(s, view, T){
    const strany = [];
    const sekcie = s.sekcie.filter(x => x.zahrnuta);
    const vsetky = [];
    for (const sk of sekcie) { vsetky.push({ sekcia: sk }); for (const r of sk.riadky.slice(0, 40)) vsetky.push({ riadok: r }); }
    const maxStran = 2, rh = 0.245, yKon = 7.15;
    let i = 0;
    for (let n = 0; n < maxStran && (n === 0 || i < vsetky.length); n++) {
      const A = repPrvky(T);
      let y = repHlavicka(A, T, "Oblasť v oneskorení — detail" + (n ? " (pokračovanie)" : ""), s.draha.nazov, (s.draha.skupina ? s.draha.skupina + " · " : "") + "oblasť " + s.draha.pct + " %", { cervena: true });
      if (n === 0 && s.odznaky.length) {
        let x = REP_L;
        for (const o of s.odznaky) {
          const t = "⚠ " + o.legenda + " po termíne " + repDM(o.datum) + " · " + o.pct + " %", w = Math.min(4.2, repSirkaTextu(t, 10, true, T.font) + 0.3);
          if (x + w > REP_W - REP_L) break;
          A.rect(x, y, w, 0.34, { fill: T.redBg, line: T.red, lw: 1, r: 0.06 });
          A.text(x + 0.12, y, w - 0.2, 0.34, repSkrat(t, w - 0.2, 10, true, T.font), { pt: 10, bold: true, color: T.redDark });
          x += w + 0.2;
        }
        y += 0.48;
      }
      const xP = REP_W - REP_L - 1.6, xD = REP_W - REP_L - 0.75;
      while (i < vsetky.length && y + rh <= yKon) {
        const e = vsetky[i];
        if (e.sekcia) {
          if (y + rh * 2.6 > yKon) break;                      // nadpis sekcie nie osamote na konci strany
          const sk = e.sekcia;
          A.rect(REP_L, y, REP_CW, 0.36, { fill: T.panel });
          A.text(REP_L + 0.15, y, REP_CW - 3.6, 0.36, repSkrat("▾ " + sk.nazov, REP_CW - 3.6, 11, true, T.font), { pt: 11, bold: true, color: T.textSec });
          const meta = sk.pocetPodPrahom + " pod prahom · " + sk.pct + " % · " + repDMR(sk.finish);
          A.text(REP_W - REP_L - 3.3, y, 3.2, 0.36, repSkrat(meta, 3.2, 9, true, T.font), { pt: 9, bold: true, color: T.textSec, align: "r" });
          y += 0.4;
        } else {
          const r = e.riadok;
          if (r.podPrahom) { A.rect(REP_L, y, REP_CW, rh, { fill: T.redBg }); A.rect(REP_L, y, 0.05, rh, { fill: T.red }); }
          const odsad = Math.min(4, Math.max(1, r.hlbka)) * 0.24;
          const meno = (r.milnik ? "◆ " : "") + r.nazov;
          const wM = xP - REP_L - 0.1 - odsad;
          A.text(REP_L + 0.1 + odsad, y, wM, rh, repSkrat(meno, wM, 9, r.hlbka <= 1 && !r.milnik, T.font),
            { pt: 9, bold: r.hlbka <= 1 && !r.milnik, italic: r.milnik, color: r.podPrahom ? T.redDark : (r.hlbka > 1 ? T.textSec : T.text) });
          A.text(xP, y, 0.6, rh, r.pct + " %", { pt: 9, bold: true, color: r.podPrahom ? T.red : repFarbaStavu(r.pct, view.farby, T), align: "r" });
          A.text(xD, y, 0.75, rh, repDMR(r.finish), { pt: 8, color: T.textTer, align: "r" });
          y += rh;
        }
        i++;
      }
      strany.push({ prvky: A.prvky, nadpis: "Oneskorenie: " + s.draha.kratky + (n ? " (2)" : "") });
      if (i >= vsetky.length) break;
    }
    if (i < vsetky.length) {
      const zost = vsetky.slice(i).filter(e => e.sekcia).length;
      const posl = strany[strany.length - 1];
      posl.prvky.push({ t: "text", x: REP_L, y: 7.18, w: REP_CW, h: 0.18, s: "Nezobrazené: " + (vsetky.length - i) + " riadkov" + (zost ? " (" + zost + " pod-sekcií)" : "") + " — celý zoznam je v XLSX.", pt: 8, italic: true, color: T.textTer, align: "l", valign: "m", font: T.font });
    }
    if (!sekcie.length) strany[0].prvky.push({ t: "text", x: REP_L, y: 2.0, w: REP_CW, h: 0.3, s: "Žiadna pod-sekcia nie je vybraná do výstupu.", pt: 11, color: T.textSec, align: "l", valign: "m", font: T.font });
    return strany;
  } };

// ── 14. Zapisovač SVG (náhľad 1:1 z layoutu) ────────────────────
function repEsc(s){ return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function repSvgStrana(layout, strana, volby){
  const k = 96, f = n => Math.round(n * k * 100) / 100;
  volby = volby || {};
  const fontSvg = layout.font === "Arial" ? "Arial, 'Liberation Sans', Helvetica, sans-serif" : "Calibri, Carlito, 'Segoe UI', Arial, sans-serif";
  const o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + f(layout.sirka) + " " + f(layout.vyska) + '"' + (volby.trieda ? ' class="' + repEsc(volby.trieda) + '"' : "") + ' font-family="' + fontSvg + '">'];
  o.push('<rect x="0" y="0" width="' + f(layout.sirka) + '" height="' + f(layout.vyska) + '" fill="#' + layout.bg + '"/>');
  for (const p of strana.prvky) {
    if (p.t === "rect") o.push('<rect x="' + f(p.x) + '" y="' + f(p.y) + '" width="' + f(p.w) + '" height="' + f(p.h) + '"' + (p.r ? ' rx="' + f(p.r) + '"' : "") +
      ' fill="' + (p.fill ? "#" + p.fill : "none") + '"' + (p.line ? ' stroke="#' + p.line + '" stroke-width="' + (p.lw || 0.75) * 96 / 72 + '"' : "") + "/>");
    else if (p.t === "line") o.push('<line x1="' + f(p.x1) + '" y1="' + f(p.y1) + '" x2="' + f(p.x2) + '" y2="' + f(p.y2) + '" stroke="#' + p.color + '" stroke-width="' + (p.lw || 0.75) * 96 / 72 + '"' + (p.dash ? ' stroke-dasharray="4 3"' : "") + "/>");
    else if (p.t === "mark") {
      const x = p.x, y = p.y, r = p.s / 2, st = ' fill="#' + p.fill + '" stroke="#' + p.line + '" stroke-width="' + (p.lw || 1) * 96 / 72 + '"';
      if (p.tvar === "stvorec") o.push('<rect x="' + f(x - r) + '" y="' + f(y - r) + '" width="' + f(p.s) + '" height="' + f(p.s) + '"' + st + "/>");
      else if (p.tvar === "kosostvorec") o.push('<polygon points="' + [[x, y - r * 1.15], [x + r * 1.15, y], [x, y + r * 1.15], [x - r * 1.15, y]].map(q => f(q[0]) + "," + f(q[1])).join(" ") + '"' + st + "/>");
      else o.push('<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '"' + st + "/>");
    } else if (p.t === "kolac") {
      const sum = p.diely.reduce((s, d) => s + d.v, 0);
      let a = -Math.PI / 2;
      for (const d of p.diely) {
        if (!(d.v > 0)) continue;
        const da = d.v / sum * 2 * Math.PI, st = ' fill="#' + d.farba + '" stroke="#' + (p.okraj || layout.bg) + '" stroke-width="1.5"';
        if (da >= 2 * Math.PI - 1e-6) { o.push('<circle cx="' + f(p.cx) + '" cy="' + f(p.cy) + '" r="' + f(p.r) + '"' + st + "/>"); break; }
        const x0 = p.cx + p.r * Math.cos(a), y0 = p.cy + p.r * Math.sin(a), x1 = p.cx + p.r * Math.cos(a + da), y1 = p.cy + p.r * Math.sin(a + da);
        o.push('<path d="M' + f(p.cx) + " " + f(p.cy) + " L" + f(x0) + " " + f(y0) + " A" + f(p.r) + " " + f(p.r) + " 0 " + (da > Math.PI ? 1 : 0) + " 1 " + f(x1) + " " + f(y1) + ' Z"' + st + "/>");
        a += da;
      }
    } else if (p.t === "text") {
      const riadky = Array.isArray(p.s) ? p.s : [String(p.s)];
      const lh = (p.lh || 1.2) * p.pt / 72;
      const blok = riadky.length * lh;
      const top = p.valign === "t" ? p.y : p.valign === "b" ? p.y + p.h - blok : p.y + (p.h - blok) / 2;
      const x = p.align === "c" ? p.x + p.w / 2 : p.align === "r" ? p.x + p.w : p.x;
      const anchor = p.align === "c" ? "middle" : p.align === "r" ? "end" : "start";
      const atr = ' font-size="' + Math.round(p.pt * 96 / 72 * 100) / 100 + '" fill="#' + p.color + '" text-anchor="' + anchor + '"' + (p.bold ? ' font-weight="bold"' : "") + (p.italic ? ' font-style="italic"' : "");
      riadky.forEach((r, i) => o.push('<text x="' + f(x) + '" y="' + f(top + i * lh + (lh - p.pt / 72) / 2 + 0.8 * p.pt / 72) + '"' + atr + ">" + repEsc(r) + "</text>"));
    }
  }
  o.push("</svg>");
  return o.join("");
}

// ── 15. Zapisovač PPTX (PptxGenJS) — ten istý layout ────────────
function repPptx(PptxGenJS, layout, meta){
  const pres = new PptxGenJS();
  pres.layout = "LAYOUT_WIDE";
  meta = meta || {};
  if (meta.nazov) pres.title = meta.nazov;
  pres.company = ""; pres.author = meta.autor || "";
  const S = pres.shapes || pres.ShapeType;
  for (const st of layout.strany) {
    const s = pres.addSlide();
    s.background = { color: layout.bg };
    for (const p of st.prvky) {
      if (p.t === "rect") {
        const o = { x: p.x, y: p.y, w: p.w, h: p.h, fill: p.fill ? { color: p.fill } : { type: "none" }, line: p.line ? { color: p.line, width: p.lw || 0.75 } : { type: "none" } };
        if (p.r) { o.rectRadius = Math.min(0.5, p.r / Math.min(p.w, p.h)); s.addShape(S.ROUNDED_RECTANGLE || S.roundRect, o); }
        else s.addShape(S.RECTANGLE || S.rect, o);
      } else if (p.t === "line") {
        const x = Math.min(p.x1, p.x2), y = Math.min(p.y1, p.y2), w = Math.abs(p.x2 - p.x1), h = Math.abs(p.y2 - p.y1);
        s.addShape(S.LINE || S.line, { x, y, w, h, flipV: (p.y2 - p.y1) * (p.x2 - p.x1) < 0, line: { color: p.color, width: p.lw || 0.75, dashType: p.dash ? "dash" : "solid" } });
      } else if (p.t === "mark") {
        const r = p.s / 2, sh = p.tvar === "stvorec" ? (S.RECTANGLE || S.rect) : p.tvar === "kosostvorec" ? (S.DIAMOND || S.diamond) : (S.OVAL || S.ellipse);
        const k = p.tvar === "kosostvorec" ? 1.15 : 1;
        s.addShape(sh, { x: p.x - r * k, y: p.y - r * k, w: p.s * k, h: p.s * k, fill: { color: p.fill }, line: { color: p.line, width: p.lw || 1 } });
      } else if (p.t === "kolac") {
        // natívny graf PowerPointu, nie obrázok (koláč generátora bol natiahnutá elipsa, §3.4)
        const D = p.diely.filter(d => d.v > 0);
        s.addChart((pres.charts && pres.charts.PIE) || "pie", [{ name: "Zložky", labels: D.map(d => d.nazov), values: D.map(d => d.v) }],
          { x: p.cx - p.r, y: p.cy - p.r, w: 2 * p.r, h: 2 * p.r, chartColors: D.map(d => d.farba), showLegend: false, showValue: false, showPercent: false,
            showLabel: false, showTitle: false, firstSliceAng: 0, layout: { x: 0, y: 0, w: 1, h: 1 }, dataBorder: { pt: 1, color: p.okraj || layout.bg } });
      } else if (p.t === "text") {
        const riadky = Array.isArray(p.s) ? p.s : [String(p.s)];
        s.addText(riadky.join("\n"), { x: p.x, y: p.y, w: p.w, h: p.h, fontSize: p.pt, bold: !!p.bold, italic: !!p.italic, color: p.color,
          fontFace: p.font || layout.font, align: p.align === "c" ? "center" : p.align === "r" ? "right" : "left",
          valign: p.valign === "t" ? "top" : p.valign === "b" ? "bottom" : "middle", margin: 0, wrap: false, fit: "none",
          lineSpacingMultiple: p.lh ? p.lh / 1.2 : undefined });
      }
    }
  }
  return pres;
}

// ── 16. Protokol pred odoslaním: len počty a kódy, reťazce do 100 znakov ─
function repProtokolOrez(x, hlbka){
  hlbka = hlbka || 0;
  if (x == null || typeof x === "number" || typeof x === "boolean") return x;
  if (typeof x === "string") return x.length > 100 ? x.slice(0, 99) + "…" : x;
  if (hlbka >= 4) return null;
  if (Array.isArray(x)) return x.slice(0, 200).map(v => repProtokolOrez(v, hlbka + 1));
  const o = {}; for (const [k, v] of Object.entries(x)) o[k] = repProtokolOrez(v, hlbka + 1); return o;
}

// Vodoznak konceptu (§9.2): výstupy neuzavretého cyklu ho nesú na každej strane.
function repVodoznak(layout){
  const T = repTema(layout.tema);
  for (const st of layout.strany) st.prvky.push({ t: "text", x: REP_L, y: 7.24, w: 4.5, h: 0.18, s: "PRACOVNÁ VERZIA — cyklus nie je uzavretý", pt: 8, bold: true, color: T.red, align: "l", valign: "m", font: T.font });
  return layout;
}

// ── 17. Appka: modul Reporting v skupine B2B (§10; samostatný od č. 305) ─
const REP = { pid: null, pohlad: "programy", programy: null, program: null, profil: null, profilVerzia: 0, profilNavrh: null,
  vstupy: [], cykly: [], cyklus: null, cyklusObsah: null, krok: "kontrola", plany: {}, registre: {}, chyba: "", pracuje: "",
  verziaSnimka: null, programTab: "reporty", novy: null, obsahCyklov: {}, obsahNacitava: {}, cyklusPanel: null, porovnanie: null, obdobia: {} };

// Textové polia ako vstupy .mfield (CSS appky textarea neštýluje).
const REP_TEXTAREA = "width:100%;box-sizing:border-box;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:10px;padding:10px 12px;font:inherit;font-size:14px;line-height:1.45;resize:vertical";
function repJeUzky(){ return (window.innerWidth || 1280) < 900; }
function repMozemPisat(){ const o = b2bMojaOsoba(); return !!(o && (o.spravca || o.rola !== "management")); }
function repPrekresli(){ if (typeof appB2bReport === "function") appB2bReport(); repOverlayKresli(); repVstupOknoKresli(); }   // samostatný modul Reporting (č. 305)
function repChyba(e, co){ console.error("Reporting " + co, e); REP.pracuje = ""; alert(co + ": " + ((e && e.message) || e)); repPrekresli(); }
const REP_DRUHY = { plan: "Plán (MS Project .mpp alebo XML)", issue: "Issue Log", ct: "Commitment Tracker", dep: "Dependency Log", zistenia: "Register zistení",
  register: "Register projektu (požiadavky, hypotézy, riziká, otvorené body)", md: "Človekodni expertov (mesiace × oblasti × experti)",
  stat: "Štatistické dáta (počty po dňoch, týždňoch alebo položkách)" };

function repZalozkaHtml(){
  repStyl();
  if (REP.pid !== B2B.pid) { Object.assign(REP, { pid: B2B.pid, pohlad: "programy", programy: null, program: null, cyklus: null, plany: {}, registre: {}, ov: null, importVysledky: null, reg: null, zistHist: null, zistCitanie: null, prijate: [], prijemAdresa: null, prijateNove: {}, programTab: "reporty", novy: null, obsahCyklov: {}, obsahNacitava: {}, cyklusPanel: null, porovnanie: null, obdobia: {} }); repNacitajProgramy(); }
  if (REP.programy == null) return '<div class="aempty">Načítavam programy…</div>';
  if (REP.chyba) return '<div class="card" style="padding:12px 14px;border-color:var(--neg)"><b style="color:var(--neg)">Reporting sa nepodarilo načítať</b><div class="csub">' + esc(REP.chyba) + '</div><button class="aabtn" onclick="repNacitajProgramy()">Skúsiť znova</button></div>';
  const prac = REP.pracuje ? '<div class="card" style="padding:8px 12px;margin-bottom:10px"><span class="csub" style="margin:0">⏳ ' + esc(REP.pracuje) + '</span></div>' : "";
  if (REP.pohlad === "program" && REP.program) return prac + repProgramHtml();
  if (REP.pohlad === "novy" && REP.program && REP.novy) return prac + repNovyHtml();
  if (REP.pohlad === "profil" && REP.program) return prac + repProfilHtml();
  if (REP.pohlad === "cyklus" && REP.cyklus) return prac + repCyklusHtml();
  if (REP.pohlad === "zistenia" && REP.program) return prac + repZisteniaHtml();
  if (REP.pohlad === "register" && REP.reg && REP.program) return prac + repRegHtml();
  return prac + repProgramyHtml();
}

async function repNacitajProgramy(){
  try {
    REP.chyba = "";
    const { data, error } = await sb.from("b2b_programy").select("id, projekt_id, nazov, kod, stav, profil_verzia, vytvoril, vytvorene, upravil, upravene").eq("projekt_id", REP.pid).order("vytvorene");
    if (error) throw error;
    REP.programy = data || [];
    const ids = REP.programy.map(p => p.id);
    REP.posledne = {};
    if (ids.length) {
      const { data: cy } = await sb.from("b2b_rep_cykly").select("id, program_id, stav_ku_dnu, nazov, stav, verzia, upravene").in("program_id", ids).order("stav_ku_dnu", { ascending: false });
      for (const c of cy || []) if (!REP.posledne[c.program_id]) REP.posledne[c.program_id] = c;
      REP.prijateNove = {};
      const pr = await sb.from("b2b_rep_prijate").select("program_id").in("program_id", ids).eq("stav", "nove");
      if (pr.error) { if (!repPrijemBezTabulky(pr.error)) console.error("Reporting: prijaté e-mailom", pr.error); }
      else for (const x of pr.data || []) REP.prijateNove[x.program_id] = (REP.prijateNove[x.program_id] || 0) + 1;
    }
  } catch (e) { REP.programy = REP.programy || []; REP.chyba = (e && e.message) || String(e); console.error("Reporting programy", e); }
  repPrekresli();
}

function repProgramyHtml(){
  const sprav = b2bSomSpravca();
  const zoz = REP.programy.filter(p => p.stav !== "archiv").map(p => {
    const c = REP.posledne && REP.posledne[p.id];
    return '<div class="card" style="padding:10px 14px;margin-bottom:8px;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<div><b>' + esc(p.nazov) + '</b> <span class="csub" style="margin:0 0 0 4px">' + esc(p.kod) + '</span><div class="csub" style="margin:2px 0 0">' +
      (c ? "posledný report k " + esc(repDMR(c.stav_ku_dnu)) + " · " + esc({ koncept: "koncept", uzavrety: "uzavretý", odoslany: "odoslaný" }[c.stav] || c.stav) : "zatiaľ bez reportu") +
      (p.profil_verzia ? "" : " · profil nie je nastavený") +
      (REP.prijateNove && REP.prijateNove[p.id] ? ' · <b>📥 ' + REP.prijateNove[p.id] + " z e-mailu čaká</b>" : "") + '</div></div>' +
      '<button class="aabtn pri" onclick="repOtvorProgram(\'' + esc(p.id) + '\')">Otvoriť</button></div>';
  }).join("");
  return '<div class="card" style="padding:12px 14px;margin-bottom:10px"><b>Projektový reporting</b><div class="csub" style="margin:4px 0 0">Z plánu MS Project a registrov (Issue Log, záväzky, závislosti, zistenia) zostaví report s rovnakými pravidlami v každom cykle. ' +
    'Vstupy sú v cloude projektu šifrované a vidí ich len tím projektu.</div></div>' +
    (zoz || '<div class="aempty">Projekt zatiaľ nesleduje žiadny program.</div>') +
    (sprav && !repJeUzky() ? '<div class="card" style="padding:10px 14px"><b>Nový program</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' +
      '<input id="repNovyNazov" placeholder="Názov programu" maxlength="200" style="flex:2;min-width:180px">' +
      '<input id="repNovyKod" placeholder="Kód (A–Z, 0–9)" maxlength="10" style="flex:1;min-width:110px;text-transform:uppercase">' +
      '<button class="aabtn pri" onclick="repZalozProgram()">Založiť</button></div><div class="csub">Kód ide do názvov súborov (napr. <code>ALFA_Roadmapa_2026-06-25.pptx</code>).</div></div>' : "");
}

async function repZalozProgram(){
  const nazov = (document.getElementById("repNovyNazov").value || "").trim(), kod = (document.getElementById("repNovyKod").value || "").trim().toUpperCase();
  if (!nazov) return alert("Zadajte názov programu.");
  if (!/^[A-Z0-9]{2,10}$/.test(kod)) return alert("Kód má 2–10 znakov A–Z a 0–9.");
  try { const { error } = await sb.rpc("b2b_program_zaloz", { p_projekt: REP.pid, p_nazov: nazov, p_kod: kod }); if (error) throw error; await repNacitajProgramy(); }
  catch (e) { repChyba(e, "Program sa nepodarilo založiť"); }
}

async function repOtvorProgram(id){
  const iny = !REP.program || REP.program.id !== id;
  // Nahratie súboru z obrazovky nového reportu alebo z rozpracovaného reportu
  // program načíta nanovo — človek pritom ostáva tam, kde súbor pridal.
  const ostan = !iny && ((REP.pohlad === "novy" && REP.novy) || (REP.pohlad === "cyklus" && REP.cyklus && REP.cyklus.program_id === id));
  REP.program = REP.programy.find(p => p.id === id) || null;
  if (!REP.program) return;
  if (iny) { REP.programTab = "reporty"; REP.novy = null; REP.cyklusPanel = null; REP.porovnanie = null; REP.obdobia = {}; }
  if (!ostan) REP.pohlad = "program";
  REP.pracuje = "Načítavam program…"; repPrekresli();
  try {
    const [pr, vs, cy, rz] = await Promise.all([
      b2bEdge("rep_profil_nacitaj", { program: id }),
      sb.from("b2b_rep_vstupy").select("id, program_id, druh, nazov_suboru, sha256, velkost, datum_suboru, povodny_velkost, protokol, nahral, nahrane").eq("program_id", id).order("nahrane", { ascending: false }),
      sb.from("b2b_rep_cykly").select("id, program_id, stav_ku_dnu, nazov, stav, verzia, vytvoril, vytvorene, upravil, upravene").eq("program_id", id).order("stav_ku_dnu", { ascending: false }),
      b2bEdge("rep_register_nacitaj", { program: id, druh: "zistenia" }) ]);
    if (vs.error) throw vs.error; if (cy.error) throw cy.error;
    REP.registre = { zistenia: { verzia: rz.verzia || 0, obsah: rz.obsah || repZisteniaPrazdny(), zmenene: false } };
    await Promise.all(REP_REGISTRE_PROGRAMU.map(repNacitajRegisterDruh));
    REP.profil = pr.obsah || null; REP.profilVerzia = pr.verzia || 0;
    REP.vstupy = vs.data || []; REP.cykly = cy.data || [];
    await repPrijemNacitaj(id);
    REP.pracuje = "";
  } catch (e) { return repChyba(e, "Program sa nepodarilo načítať"); }
  repPrekresli();
  repObsahyCyklovNacitaj();
}

function repPosledny(druh){ return REP.vstupy.find(v => v.druh === druh) || null; }
async function repNacitajVstup(id){
  if (REP.plany[id]) return REP.plany[id];
  const d = await b2bEdge("rep_vstup_nacitaj", { vstup: id });
  REP.plany[id] = d.obsah;
  return d.obsah;
}
function repProtokolText(v){
  const p = v.protokol || {};
  if (v.druh === "register") return repAnProtokolText(p);
  if (v.druh === "md") return repMdProtokolText(p);
  if (v.druh === "stat") return repStatProtokolText(p);
  if (v.druh === "plan") return (p.ulohy || 0) + " úloh · " + (p.milniky || 0) + " míľnikov" + (p.pridane || p.odobrate ? " · +" + (p.pridane || 0) + " / −" + (p.odobrate || 0) + " oproti minulému" : "") + (p.premenovane ? " · " + p.premenovane + " premenovaných" : "");
  const k = [];
  k.push((p.riadky || 0) + " záznamov");
  if (p.duplicitneId && p.duplicitneId.length) k.push(p.duplicitneId.length + " duplicitných ID");
  if (p.chybajucePovinne && p.chybajucePovinne.length) k.push("chýba: " + p.chybajucePovinne.join(", "));
  const dt = p.datumy || {}; if (dt.americke || dt.bezRoka || dt.neplatne) k.push("dátumy: " + [dt.americke ? dt.americke + "× M/D/RR" : "", dt.bezRoka ? dt.bezRoka + "× bez roka" : "", dt.neplatne ? dt.neplatne + "× neplatné" : ""].filter(Boolean).join(", "));
  if (p.prazdnyStav) k.push(p.prazdnyStav + "× prázdny stav");
  if (p.oproti) k.push(repRegRozdielText(p.oproti) + " oproti minulej verzii");
  return k.join(" · ");
}

// ═══ Program podľa období (R17): Reporty · Vstupy a registre · Nastavenie ═══
// Program sa otvára zoznamom reportov — rozpracovaný hore, uzavreté so súbormi,
// z ktorých vznikli, a s výstupmi. Knižnica vstupov (história verzií, šablóny,
// e-mail, register zistení) a profil sú v ďalších záložkách. Do R17 bolo všetko
// na jednej obrazovke (pripravenosť, vstupy, cykly) a vstupy sa nahrávali tu, ale
// vyberali v cykle — v tom sa dalo stratiť (Roman, 3. 12. 2026).
const REP_STAV_CYKLU = { koncept: "koncept", uzavrety: "uzavretý", odoslany: "odoslaný" };
const REP_DRUH_KRATKO = { plan: "Plán", issue: "Issue Log", ct: "Commitment Tracker", dep: "Dependency Log", register: "Register projektu", md: "Človekodni expertov", stat: "Štatistické dáta" };
function repNazovCyklu(c){ return (c && c.nazov) || ("Report k " + repDMR(c && c.stav_ku_dnu)); }
// Názov s dátumom bez opakovania: „November 2026 · k 4. 11. 2026“, bez vlastného názvu len „Report k 4. 11. 2026“.
function repNazovSDatumom(c){ return c && c.nazov ? c.nazov + " · k " + repDMR(c.stav_ku_dnu) : repNazovCyklu(c); }
// Slovenský počet: repSk(4, "míľnik sa posunul", "míľniky sa posunuli", "míľnikov sa posunulo").
function repSk(n, jeden, dva, vela){ return n === 1 ? jeden : n >= 2 && n <= 4 ? dva : vela; }
// S čím sa report porovnáva — menom reportu, keď porovnanie prišlo z neho (popis
// v dátach ostáva „cyklus k …“, ide aj do zdroja strán reportu).
function repPorovnaniePopis(por){
  const c = por && por.cyklus && (REP.cykly || []).find(x => x.id === por.cyklus);
  return c ? repNazovSDatumom(c) : (por && por.popis) || "staršou snímkou plánu";
}
// Predošlý report = najbližší starší podľa stavu ku dňu (nie podľa založenia).
// test(obsah) zužuje na druh (repMaPlan = úplný report, repMaStat = report so štatistikami);
// report, ktorého obsah ešte nie je načítaný, sa pri zúžení preskočí (repObsahyVsetky).
function repCyklusPred(stav, okrem, test){
  return (REP.cykly || []).filter(c => c.id !== okrem && stav && c.stav_ku_dnu < stav && (!test || test(repObsahZCache(c)))).sort((a, b) => (a.stav_ku_dnu < b.stav_ku_dnu ? 1 : -1))[0] || null;
}
// Obsah reportu (vstupy, porovnanie, úsudok) zo servera, pamäť podľa verzie —
// uzavretý sa nemení, koncept novou verziou.
function repObsahZCache(c){ const m = c && REP.obsahCyklov[c.id]; return m && m.verzia === c.verzia ? m.obsah : null; }
async function repObsahCyklu(c){
  const m = repObsahZCache(c);
  if (m) return m;
  const o = ((await b2bEdge("rep_cyklus_nacitaj", { cyklus: c.id })).obsah) || {};
  REP.obsahCyklov[c.id] = { verzia: c.verzia, obsah: o };
  return o;
}
// Zoznam reportov ukazuje vstupy každého — obsahy sa načítajú na pozadí naraz.
function repObsahyCyklovNacitaj(){
  const pid = REP.program && REP.program.id, zoz = (REP.cykly || []).filter(c => !repObsahZCache(c));
  if (!pid || !zoz.length) return;
  Promise.all(zoz.map(c => repObsahCyklu(c).catch(e => { console.error("Reporting: obsah reportu " + c.id, e); return null; })))
    .then(() => { if (REP.program && REP.program.id === pid && (REP.pohlad === "program" || REP.pohlad === "novy" || REP.pohlad === "cyklus")) repPrekresli(); });
}
// Čip vstupu: zelený = iný súbor než v predošlom reporte, oranžový = ten istý
// (predId undefined = nie je s čím porovnať, čip je neutrálny).
function repCipVstupuHtml(d, id, predId){
  const v = REP.vstupy.find(x => x.id === id);
  if (!v) return "";
  const st = predId === undefined ? "" : id === predId ? "stary" : "novy";
  const t = REP_DRUH_KRATKO[d] + " · " + (d === "plan" ? "stav " : "") + repDMR(repStavVstupu(v)) + (st === "stary" ? " · nezmenený" : st === "novy" ? " · nový" : "");
  return '<span class="rep-vcip' + (st ? " rep-vcip-" + st : "") + '" title="' + esc(v.nazov_suboru + (st === "stary" ? " — ten istý súbor ako v predošlom reporte" : "")) + '">' + esc(t) + "</span>";
}
function repCipyVstupovHtml(V, Vpred){
  return Object.keys(REP_DRUH_KRATKO).filter(d => (V || {})[d]).map(d => repCipVstupuHtml(d, V[d], Vpred ? (Vpred[d] || null) : undefined)).join("");
}
function repSuborInputHtml(){
  return '<input type="file" id="repDropInput" multiple accept=".xml,.xlsx,.xlsm,.mpp" style="display:none" onchange="repImportSubory(this.files, REP.importDruh)">';
}

function repProgramHtml(){
  const p = REP.program, pis = repMozemPisat() && p.stav !== "archiv", uzky = repJeUzky();
  const hlav = '<div class="rep-hlav">' +
    '<div><button class="aabtn" onclick="REP.pohlad=\'programy\';repPrekresli()">‹ Programy</button> <b style="font-size:15px;margin-left:6px">' + esc(p.nazov) + '</b> <span class="csub" style="margin:0">' + esc(p.kod) + '</span></div>' +
    (!uzky && pis && REP.profil && (repPosledny("plan") || repPosledny("stat")) ? '<button class="aabtn pri" onclick="repNovyCyklus()">+ Nový report</button>' : "") + '</div>';
  if (uzky) return hlav + repMobilPrehladHtml();
  const t = REP.programTab || "reporty", nove = (REP.prijate || []).filter(x => x.stav === "nove").length;
  const tab = (k, n) => '<button type="button" role="tab" class="rep-tab' + (t === k ? " on" : "") + '" aria-selected="' + (t === k) + '" onclick="REP.programTab=\'' + k + '\';repPrekresli()">' + n + "</button>";
  const taby = '<div class="rep-taby" role="tablist" aria-label="Časti programu">' + tab("reporty", "Reporty") + tab("porovnanie", "Porovnanie") + tab("vstupy", "Vstupy a registre" + (nove ? " · 📥 " + nove : "")) + tab("nastavenie", "Nastavenie programu") + "</div>";
  return hlav + taby + (t === "porovnanie" ? repPorovnanieTabHtml() : t === "vstupy" ? repVstupyTabHtml(pis) : t === "nastavenie" ? repNastavenieHtml(pis) : repReportyHtml(pis));
}

function repReportyHtml(pis){
  let h = "";
  if (!repPosledny("plan") && !repPosledny("stat")) h += '<div class="card" style="padding:12px 14px;margin-bottom:10px;border-color:var(--acc)"' + (pis ? ' ondragover="event.preventDefault()" ondrop="repDrop(event)"' : "") + '><b>1. Nahrajte plán z MS Project</b><div class="csub" style="margin:4px 0 8px">Súbor <b>.mpp</b> (MS Project 2010 a novší) alebo XML (Súbor → Uložiť ako → XML). Plán sa prečíta v prehliadači; na server ide len potrebný výťah (úlohy, míľniky, % a vlastné polia), šifrovane, a pôvodný súbor zbalený na kontrolu.</div>' +
    (pis ? '<button class="aabtn pri" onclick="repVyberSubor(\'plan\')">Nahrať plán</button>' + repSuborInputHtml() : "") +
    '<div class="csub" style="margin:8px 0 0">Program bez plánu: nahrajte štatistické dáta (XLSX) — report pôjde len zo štatistík.' + (pis ? ' <button class="aabtn" onclick="repVyberSubor(\'stat\')">Nahrať štatistiky</button>' : "") + "</div></div>";
  else if (!REP.profil && !repPosledny("plan")) h += '<div class="card" style="padding:12px 14px;margin-bottom:10px;border-color:var(--acc)"><b>2. Nastavte štatistiky programu</b><div class="csub" style="margin:4px 0 6px">Program nemá plán — report pôjde len zo štatistík. Nástroj navrhne snímky zo súborov; názvy, skupiny a zloženie snímok potvrdíte.</div><button class="aabtn pri" onclick="repOtvorProfil()">Nastaviť štatistiky</button></div>';
  else if (!REP.profil) h += '<div class="card" style="padding:12px 14px;margin-bottom:10px;border-color:var(--acc)"><b>2. Nastavte profil programu</b><div class="csub" style="margin:4px 0 6px">Nástroj navrhne oblasti, fázy a dlaždice z plánu; vy ich potvrdíte.</div><button class="aabtn pri" onclick="repOtvorProfil()">Navrhnúť profil z plánu</button></div>';
  const nove = (REP.prijate || []).filter(x => x.stav === "nove"), nac = nove.filter(x => x.subor_nazov);
  if (nove.length) h += '<div class="card rep-pas" style="border-color:var(--brand)"><div style="flex:1;min-width:220px"><b>📥 ' + nove.length + " " + (nove.length === 1 ? "súbor prišiel" : nove.length < 5 ? "súbory prišli" : "súborov prišlo") + ' e-mailom programu</b>' +
    '<div class="csub" style="margin:2px 0 0">' + esc(nove.map(x => x.subor_nazov || "príloha").slice(0, 4).join(", ")) + (nove.length > 4 ? " …" : "") + " — po načítaní ich nový report použije sám.</div></div>" +
    (pis && nac.length ? '<button class="aabtn pri" onclick="repPrijateNacitaj()">Načítať</button>' : "") + '<button class="aabtn" onclick="REP.programTab=\'vstupy\';repPrekresli()">Zobraziť</button></div>';
  h += repImportVysledkyHtml();
  const kon = REP.cykly.filter(c => c.stav === "koncept"), uz = REP.cykly.filter(c => c.stav !== "koncept");
  if (kon.length) h += '<div class="rep-sekcia">Rozpracované</div>' + kon.map(c => {
    const O = repObsahZCache(c), por = (O && O.porovnanie) || {};
    return '<div class="card rep-pas"><div style="flex:1;min-width:240px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:16px">' + esc(repNazovCyklu(c)) + '</b><span class="rep-stav rep-stav-koncept">Koncept · verzia ' + c.verzia + "</span></div>" +
      '<div class="csub" style="margin:3px 0 0">stav ku dňu ' + esc(repDMR(c.stav_ku_dnu)) + (O ? (repJeLenStat(O) ? " · len štatistiky" + (por.stat ? " · porovnáva sa s reportom k " + esc(repDMR(por.statStav || por.stavKuDnu)) : " · bez porovnania") : por.plan ? " · porovnáva sa s: " + esc(repPorovnaniePopis(por)) : " · bez porovnania") : "") + " · upravené " + esc(repCasText(c.upravene)) + "</div>" +
      '<div class="rep-vcipy">' + (O ? repCipyVstupovHtml(O.vstupy, repVstupyPred(c.stav_ku_dnu, c.id, O)) : '<span class="csub" style="margin:0">načítavam vstupy…</span>') + "</div></div>" +
      '<button class="aabtn pri" onclick="repOtvorCyklus(\'' + esc(c.id) + '\')">Pokračovať</button></div>';
  }).join("");
  if (uz.length) h += '<div class="rep-sekcia">Uzavreté reporty <span class="csub" style="margin:0 0 0 6px;font-weight:400">uzavretý report sa nemení — otvoríte presne to, čo sa vtedy odoslalo</span></div>' +
    '<div class="card" style="padding:0;overflow-x:auto"><table class="rep-tab-obd"><thead><tr><th scope="col">Report</th><th scope="col">Vstupy</th><th scope="col"><span class="rep-skryte">Akcie</span></th></tr></thead><tbody>' + uz.map(c => {
      const O = repObsahZCache(c);
      return "<tr><td><b>" + esc(repNazovCyklu(c)) + "</b>" + (repJeLenStat(O) ? ' <span class="rep-vcip">len štatistiky</span>' : "") + '<div class="csub" style="margin:2px 0 0">k ' + esc(repDMR(c.stav_ku_dnu)) + " · " + esc(REP_STAV_CYKLU[c.stav] || c.stav) + " " + esc(repDMR(String(c.upravene || "").slice(0, 10))) + " · verzia " + c.verzia + "</div></td>" +
        '<td><div class="rep-vcipy" style="margin:0">' + (O ? repCipyVstupovHtml(O.vstupy, repVstupyPred(c.stav_ku_dnu, c.id, O)) : '<span class="csub" style="margin:0">načítavam…</span>') + "</div></td>" +
        '<td style="text-align:right;white-space:nowrap"><button class="aabtn" title="Stiahnuť report (PowerPoint) z uzavretej snímky" onclick="repStiahniZoZoznamu(\'' + esc(c.id) + '\',\'roadmapa\')">⬇ PPTX</button> ' +
        '<button class="aabtn" title="Stiahnuť celý report ako PDF" onclick="repStiahniZoZoznamu(\'' + esc(c.id) + '\',\'pdf\')">⬇ PDF</button> ' +
        '<button class="aabtn pri" onclick="repOtvorCyklus(\'' + esc(c.id) + '\')">Otvoriť</button></td></tr>';
    }).join("") + "</tbody></table></div>" +
    '<div class="csub" style="margin:6px 2px 0">Zelený čip = nový súbor oproti predošlému reportu, oranžový = ten istý súbor ako minule.</div>';
  if (!REP.cykly.length && (repPosledny("plan") || repPosledny("stat")) && REP.profil) h += '<div class="aempty">Zatiaľ žiadny report. Prvý založíte tlačidlom <b>+ Nový report</b>.</div>';
  return h;
}

function repVstupyTabHtml(pis){
  const sablona = d => d === "plan" || d === "register" || d === "md" || d === "stat" ? "" : '<button class="aabtn" title="Prázdna šablóna so zoznamami hodnôt a pokynmi" onclick="repStiahniSablonu(\'' + d + '\')">Šablóna</button>';
  const vstupy = repDruhyVstupov().map(d => {
    const v = repPosledny(d);
    return '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--line);align-items:center;flex-wrap:wrap"' +
      (pis ? ' ondragover="event.preventDefault()" ondrop="event.preventDefault();repImportSubory(event.dataTransfer.files,\'' + d + '\')"' : "") + '>' +
      '<div style="min-width:220px;flex:1"><b>' + esc(REP_DRUHY[d]) + '</b><div class="csub" style="margin:0">' + (v ? esc(repZdrojVerzie(v)) + " · " + esc(String(v.nahrane || "").slice(0, 10)) + " · " + esc(repProtokolText(v)) : "zatiaľ nenahraté") + '</div>' + (d === "stat" ? repStatSuboryHtml(v) : "") + repHistoriaHtml(d) + '</div>' +
      '<div style="display:flex;gap:6px">' + sablona(d) + (v && REP_REG_UPRAVITELNE.includes(d) ? '<button class="aabtn" onclick="repRegOtvor(\'' + d + '\')">' + (pis && !repJeUzky() ? "Upraviť" : "Zobraziť") + "</button>" : "") +
      (pis ? '<label class="aabtn" style="cursor:pointer">' + repNahratText(d, !!v) + '<input type="file" accept="' + (d === "plan" ? ".mpp,.xml" : ".xlsx,.xlsm") + '"' + (d === "stat" ? " multiple" : "") + ' style="display:none" onchange="' + (d === "stat" ? "repImportSubory(this.files,\'stat\');this.value=\'\'" : "repImport(\'" + d + "\', this)") + '"></label>' : "") + '</div></div>';
  }).join("");
  const rz = REP.registre.zistenia, zr = rz ? rz.obsah.riadky.filter(z => z.stav !== "zrusene") : [];
  const registerHtml = '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--line);align-items:center;flex-wrap:wrap">' +
    '<div style="min-width:220px;flex:1"><b>Register zistení</b><div class="csub" style="margin:0">vedie sa v portáli · ' + zr.length + " zistení, " + zr.filter(z => z.stav === "otvorene" || z.stav === "riesi").length + " otvorených" +
    (rz && rz.verzia ? " · verzia " + rz.verzia : "") + '</div></div><div style="display:flex;gap:6px">' + sablona("zistenia") +
    '<button class="aabtn pri" onclick="REP.pohlad=\'zistenia\';repPrekresli()">Otvoriť register</button></div></div>';
  return (pis ? repDropHtml() : "") + repPrijemHtml() +
    '<div class="card" style="padding:10px 14px"><b>Vstupy</b><div class="csub" style="margin:2px 0 4px">Knižnica všetkých nahratých súborov programu. Nový report si z nej vezme posledné verzie a v ňom ich môžete vymeniť. Registre vedie appka a Excel je ich vstup aj výstup: každý import aj úprava v appke je nová verzia s dátumom, staršie ostávajú v histórii a pre porovnanie. Plán sa mení len novým súborom z MS Project. Šablóna má hlavičku, zoznamy povolených hodnôt a pokyny — súbor z nej sa načíta bez úprav.</div>' + vstupy + registerHtml + '</div>';
}

function repNastavenieHtml(pis){
  const P = REP.profil;
  if (!P) return '<div class="card" style="padding:12px 14px"><b>Profil programu ešte nie je nastavený</b><div class="csub" style="margin:4px 0 6px">' + (repPosledny("plan") ? "Nástroj navrhne oblasti, fázy a dlaždice z plánu; vy ich potvrdíte." : repPosledny("stat") ? "Program nemá plán — report pôjde len zo štatistík. Nástroj navrhne snímky zo súborov." : "Najprv nahrajte plán z MS Project alebo štatistické dáta (záložka Reporty alebo Vstupy a registre).") + "</div>" +
    (repPosledny("plan") ? '<button class="aabtn pri" onclick="repOtvorProfil()">Navrhnúť profil z plánu</button>' : repPosledny("stat") ? '<button class="aabtn pri" onclick="repOtvorProfil()">Nastaviť štatistiky</button>' : "") + "</div>";
  const obl = (P.oblasti || []).filter(o => o.zobrazit !== false).length, B = P.baseline;
  if (P.bezPlanu) {                                                    // program bez plánu: oblasti, fázy ani baseline nemá
    const sn = (((P.statistiky || {}).snimky) || []).filter(x => x.zap !== false).length;
    return '<div class="card" style="padding:12px 14px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>Profil programu</b><button class="aabtn' + (pis ? " pri" : "") + '" onclick="repOtvorProfil()">' + (pis ? "Upraviť profil" : "Zobraziť profil") + "</button></div>" +
      '<div class="csub" style="margin:4px 0 0">Program bez plánu — reporty len zo štatistík · ' + (P.statistiky ? sn + " " + (sn === 1 ? "snímka" : sn >= 2 && sn <= 4 ? "snímky" : "snímok") + " štatistík" : "štatistiky podľa automatického návrhu zo súborov") + (P.tema && REP_TEMY[P.tema] ? " · téma " + esc(REP_TEMY[P.tema].nazov) : "") + "</div>" +
      '<div class="csub" style="margin:4px 0 0">Profil platí pre každý report programu: názov, téma a nastavenie štatistík. Oblasti, fázy a baseline pribudnú, keď nahráte plán z MS Project.</div></div>';
  }
  return '<div class="card" style="padding:12px 14px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>Profil programu</b><button class="aabtn' + (pis ? " pri" : "") + '" onclick="repOtvorProfil()">' + (pis ? "Upraviť profil" : "Zobraziť profil") + "</button></div>" +
    '<div class="csub" style="margin:4px 0 0">' + (P.bezPlanu ? "Program bez plánu — reporty len zo štatistík · " : "") + esc(REP_SABLONY[(P.sablona && P.sablona.typ) || "standard"] || "Programová roadmapa") + (repSablonaNazov(P) ? " „" + esc(repSablonaNazov(P)) + "“" : "") + " · " + obl + " oblastí · " +
    ((P.fazy || []).length ? P.fazy.length + " fáz" : "bez fáz (report bez fázových značiek)") + (P.cielovyTermin ? " · cieľ " + esc(repDMR(P.cielovyTermin)) : " · bez cieľového termínu") + (P.tema && REP_TEMY[P.tema] ? " · téma " + esc(REP_TEMY[P.tema].nazov) : "") + "</div>" +
    '<div class="csub" style="margin:4px 0 0">Profil platí pre každý report programu: oblasti, fázy, dlaždice, téma a pravidlá výpočtu.</div></div>' +
    '<div class="card" style="padding:12px 14px"><b>Baseline programu</b><div class="csub" style="margin:4px 0 0">' + (B && B.plan ? "<b>" + esc(B.popis || "plán") + " k " + esc(repDMR(B.stavKuDnu)) + "</b> — strana Sklz proti baseline ukáže posun fázových míľnikov proti nej." : "Nie je nastavená — report je bez strany Sklz proti baseline.") +
    " Mení sa v profile programu.</div></div>";
}

// Šablóny vstupov (§4.6): CT so stĺpcami dodávateľov z posledného importu a bránami z profilu.
async function repStiahniSablonu(druh){
  try {
    const X = await ensureXlsxStyle(), F = await ensureFflate();
    const ct = repPosledny("ct"), volby = druh === "ct" ? { dodavatelia: ct && ct.protokol && ct.protokol.dodavatelia, brany: REP.profil ? REP.profil.fazy.map(f => f.kluc) : null } : null;
    downloadBlob(new Blob([repSablonaXlsx(X, F, druh, volby)], { type: REP_MIME.xlsx }), (REP.program.kod || "program") + "_Sablona_" + { issue: "IssueLog", ct: "Commitments", dep: "DependencyLog", zistenia: "RegisterZisteni" }[druh] + ".xlsx");
  } catch (e) { repChyba(e, "Šablónu sa nepodarilo pripraviť"); }
}

async function repImport(druh, input){
  const f = input.files && input.files[0]; input.value = "";
  if (!f) return;
  return repImportSubor(druh, f);
}
// Vráti súhrn { stav: ok | pozor | chyba, druh, text } pre pole na súbor. V dávke
// (volby.davka) program znova nenačítava po každom súbore a chybu vyhodí.
async function repImportSubor(druh, f, volby){
  volby = volby || {};
  REP.pracuje = "Čítam " + f.name + "…"; repPrekresli();
  try {
    const u8 = new Uint8Array(await f.arrayBuffer());
    const sha = await b2bSha256(u8);
    let obsah, protokol, datumSuboru = null;
    if (druh === "plan") {
      const plan = /\.mpp$/i.test(f.name) ? repPlanZMpp(u8, (await ensureXLSX()).CFB, f.name, f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : null)
        : repPlanZXml(new TextDecoder("utf-8").decode(u8));
      const pred = repPosledny("plan") ? await repNacitajVstup(repPosledny("plan").id) : null;
      protokol = repPlanProtokol(plan, pred);
      obsah = plan; datumSuboru = plan.projekt.statusDate || plan.projekt.lastSaved || null;
    } else if (druh === "register") {
      const r = repAnRegisterZXlsx(await ensureXLSX(), u8.buffer);
      if (!r.protokol.riadky) { REP.pracuje = ""; repPrekresli(); const t = "v súbore sa nenašiel hárok požiadaviek, hypotéz, rizík ani otvorených bodov"; if (!volby.davka) alert("Register projektu: " + t + "."); return { stav: "chyba", druh, text: "nenahraté — " + t }; }
      protokol = r.protokol; obsah = r;
      datumSuboru = f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : null;
    } else if (druh === "md") {
      const r = repMdZXlsx(await ensureXLSX(), u8.buffer);
      if (!r) { REP.pracuje = ""; repPrekresli(); const t = "v súbore sa nenašla tabuľka s hlavičkou Mesiac · Výstup / oblasť · experti a aspoň jedným mesiacom"; if (!volby.davka) alert("Človekodni expertov: " + t + "."); return { stav: "chyba", druh, text: "nenahraté — " + t }; }
      protokol = r.protokol; obsah = r;
      datumSuboru = f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : null;
    } else if (druh === "stat") {
      // Štatistické dáta (R18): tabuľky súboru sa zlúčia s posledným vstupom — viac súborov = jeden vstup
      datumSuboru = f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : null;
      const r = repStatZXlsx(await ensureXLSX(), u8.buffer, { subor: f.name, datum: datumSuboru });
      if (!r.tabulky.length) { REP.pracuje = ""; repPrekresli(); const t = "v súbore sa nenašla tabuľka s počtami" + (r.preskocene[0] ? " (" + r.preskocene[0].harok + ": " + r.preskocene[0].dovod + ")" : ""); if (!volby.davka) alert("Štatistické dáta: " + t + "."); return { stav: "chyba", druh, text: "nenahraté — " + t }; }
      const zl = repStatZluc(await repStatPredosly(), r);
      protokol = repStatProtokol(r, zl, f.name); obsah = { schema: 1, tabulky: zl.tabulky };
      const kol = repStatKolizia(zl, f.name, volby.davkaSubory);
      if (kol.length) protokol.kolizia = kol;
    } else {
      const X = await ensureXLSX();
      const r = repRegisterZXlsx(X, u8.buffer, druh);
      if (r.protokol.chybajucePovinne.length && !confirm("V súbore " + f.name + " chýbajú povinné stĺpce: " + r.protokol.chybajucePovinne.join(", ") + ".\nNahrať aj tak (neúplný import)?")) { REP.pracuje = ""; repPrekresli(); return { stav: "chyba", druh, text: "nenahraté — chýbajú povinné stĺpce" }; }
      if (druh === "zistenia") { await repZisteniaZXlsx(r); return { stav: "ok", druh, text: r.riadky.length + " riadkov zlúčených do registra" }; }
      protokol = r.protokol; obsah = { riadky: r.riadky, protokol: r.protokol };
      datumSuboru = f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : null;
      // Rozdiel oproti poslednej verzii registra (R10) — v histórii aj v súhrne importu.
      const posl = repPosledny(druh);
      if (posl) { const pred = await repNacitajVstup(posl.id); protokol.oproti = repRegRozdielPocty(repRegRozdiel((pred && pred.riadky) || [], r.riadky, druh)); }
    }
    REP.pracuje = "Ukladám šifrovane…"; repPrekresli();
    const d = await b2bEdge("rep_vstup_nahraj", { program: REP.program.id, druh, nazov: f.name, sha256: sha, velkost: u8.length, datum_suboru: datumSuboru, protokol: repProtokolOrez(protokol), obsah });
    REP.plany[d.id] = obsah;
    if (druh === "stat") REP.statPosl = { program: REP.program.id, id: d.id };
    try { const F = await ensureFflate(); await b2bEdgeSubor({ akcia: "rep_vstup_povodny", vstup: d.id }, F.gzipSync(u8)); }
    catch (e) { console.error("Reporting: pôvodný súbor sa neuložil", e); alert("Výťah sa uložil, pôvodný súbor nie (" + ((e && e.message) || e) + "). Report sa dá zostaviť; originál nahrajte znova neskôr."); }
    const vysl = { id: d.id, stav: druh === "plan" ? (protokol.bezDatumu ? "pozor" : "ok") : (repProtokolProblemy(protokol) ? "pozor" : "ok"), druh, text: repProtokolText({ druh, protokol }) +
      (druh === "plan" && protokol.od && protokol.do ? " · " + repDMR(protokol.od) + " → " + repDMR(protokol.do) : "") };
    if (!volby.davka) { await repOtvorProgram(REP.program.id); await repPouziNahrate([vysl]); if (druh === "plan" && !REP.profil) repOtvorProfil(); }
    return vysl;
  } catch (e) { if (volby.davka) { REP.pracuje = ""; throw e; } repChyba(e, "Import sa nepodaril"); return { stav: "chyba", druh, text: (e && e.message) || String(e) }; }
}

// ── Profil programu (§5) ─────────────────────────────────────
async function repOtvorProfil(){
  const v = repPosledny("plan");
  if (!v && !repPosledny("stat")) return alert("Najprv nahrajte plán alebo štatistické dáta.");
  try {
    REP.pracuje = v ? "Načítavam plán…" : "Načítavam štatistické dáta…"; repPrekresli();
    const plan = v ? await repNacitajVstup(v.id) : null;
    // štatistické dáta programu pre kartu Štatistiky; bez nich sa profil otvorí tiež
    try { REP.profilStat = await repStatPredosly(); } catch (e) { console.error("Reporting: štatistické dáta pre profil", e); REP.profilStat = null; }
    if (!plan && !REP.profil && !REP.profilStat) { REP.pracuje = ""; repPrekresli(); return alert("Štatistické dáta sa nepodarilo načítať — profil bez plánu sa nemá z čoho navrhnúť."); }
    REP.profilDoplneny = !!(REP.profil && REP.profil.bezPlanu && plan);       // profil bez plánu dostal plán — návrh oblastí a fáz treba potvrdiť
    REP.profilNavrh = repProfilNaUpravu(REP.profil, plan, REP.profilStat, { nazov: REP.program.nazov, kod: REP.program.kod });
    REP.profilPlan = plan;
    REP.pohlad = "profil"; REP.pracuje = "";
  } catch (e) { return repChyba(e, "Plán sa nepodarilo načítať"); }
  repPrekresli();
}
function repProfilHtml(){
  const P = REP.profilNavrh, pis = repMozemPisat();
  const skupOpt = k => P.skupiny.map(s => '<option value="' + esc(s.kluc) + '"' + (s.kluc === k ? " selected" : "") + ">" + esc(s.nazov) + "</option>").join("");
  const fazy = P.fazy.map((f, i) => '<tr><td><input value="' + esc(f.kluc) + '" maxlength="8" style="width:70px" onchange="REP.profilNavrh.fazy[' + i + '].kluc=this.value.trim()"></td>' +
    '<td><input value="' + esc(f.legenda || "") + '" style="width:160px" onchange="REP.profilNavrh.fazy[' + i + '].legenda=this.value"></td>' +
    '<td><input value="' + esc((f.pravidlo.obsahuje || []).join("; ")) + '" style="width:100%" onchange="REP.profilNavrh.fazy[' + i + '].pravidlo.obsahuje=this.value.split(\';\').map(x=>x.trim()).filter(Boolean)"></td>' +
    '<td style="text-align:center"><input type="checkbox"' + (f.pravidlo.lenMilniky ? " checked" : "") + ' onchange="REP.profilNavrh.fazy[' + i + '].pravidlo.lenMilniky=this.checked"></td>' +
    (pis ? '<td><button class="aabtn" title="Odobrať fázu" onclick="repProfilFazaOdober(' + i + ')">✕</button></td>' : "") + "</tr>").join("");
  // Bez fáz: povedať prečo a čo to znamená pre report (nie chybu pri uložení).
  const milniky = REP.profilPlan && REP.profilPlan.pocty ? REP.profilPlan.pocty.milniky : null;
  const bezFaz = P.fazy.length ? "" : '<div class="csub" style="margin:4px 0 6px;color:var(--ink-warn)">⚠ Návrh z plánu nenašiel fázy — ' +
    (milniky === 0 ? "plán nemá ani jeden míľnik" : "žiadny míľnik sa v pláne neopakuje aspoň dvakrát") +
    ". Report sa zostaví bez fázových značiek a žiadna oblasť sa v ňom nebude hlásiť ako oneskorená. Fázu pridajte, keď ju viete pomenovať textom z názvov úloh plánu.</div>";
  const pridaj = pis && P.fazy.length < REP_FAZY_ZNACKY.length ? '<button class="aabtn" style="margin-top:6px" onclick="repProfilFazaPridaj()">+ Pridať fázu</button>' : "";
  const oblasti = P.oblasti.map((o, i) => '<tr><td style="text-align:center"><input type="checkbox"' + (o.zobrazit !== false ? " checked" : "") + ' onchange="REP.profilNavrh.oblasti[' + i + '].zobrazit=this.checked"></td>' +
    '<td><input value="' + esc(o.kratky) + '" maxlength="40" style="width:140px" onchange="REP.profilNavrh.oblasti[' + i + '].kratky=this.value;REP.profilNavrh.oblasti[' + i + '].aliasy=[this.value]"></td>' +
    '<td class="csub" style="margin:0">' + esc(o.nazov) + '</td><td><select onchange="REP.profilNavrh.oblasti[' + i + '].skupina=this.value">' + skupOpt(o.skupina) + '</select></td></tr>').join("");
  const temy = Object.keys(REP_TEMY).map(k => '<option value="' + k + '"' + (P.tema === k ? " selected" : "") + ">" + esc(REP_TEMY[k].nazov) + "</option>").join("");
  const polia = Object.entries(P.polia.popis || {}).map(([k, v]) => esc({ kodZavazku: "kód záväzku", stitokOblasti: "štítok oblasti", bpKod: "BP kód", mmp: "príznak" }[k] || k) + " = " + esc(v)).join(" · ");
  return '<div style="margin:0 2px 10px"><button class="aabtn" onclick="REP.pohlad=\'program\';repPrekresli()">‹ ' + esc(REP.program.nazov) + '</button> <b style="margin-left:6px">Profil programu</b> ' +
    (REP.profilDoplneny ? '<span class="csub" style="margin:0">doplnený návrhom z plánu — skontrolujte oblasti a fázy a uložte</span>' : REP.profil ? '<span class="csub" style="margin:0">verzia ' + REP.profilVerzia + '</span>' : P.bezPlanu ? '<span class="csub" style="margin:0">program bez plánu — skontrolujte štatistiky a uložte</span>' : '<span class="csub" style="margin:0">návrh z plánu — skontrolujte a uložte</span>') + '</div>' +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><div style="display:flex;gap:10px;flex-wrap:wrap">' +
    '<div class="mfield" style="flex:2;min-width:200px"><label>Názov v reporte</label><input value="' + esc(P.nazov) + '" onchange="REP.profilNavrh.nazov=this.value"></div>' +
    (P.bezPlanu ? "" : '<div class="mfield" style="flex:1;min-width:150px"><label>Cieľový termín programu</label><input type="date" value="' + esc(P.cielovyTermin || "") + '" onchange="REP.profilNavrh.cielovyTermin=this.value||null"></div>') +
    '<div class="mfield" style="flex:1;min-width:180px"><label>Téma výstupov</label><select onchange="REP.profilNavrh.tema=this.value">' + temy + '</select></div>' +
    (P.bezPlanu ? "" : '<div class="mfield" style="flex:2;min-width:220px"><label>Baseline programu</label><select onchange="repBaselineNastav(this.value)"><option value="">— bez baseline —</option>' +
    REP.vstupy.filter(v => v.druh === "plan").map(v => '<option value="' + esc(v.id) + '"' + ((P.baseline || {}).plan === v.id ? " selected" : "") + ">" + esc(v.nazov_suboru + " · stav " + repDMR(repStavVstupu(v))) + "</option>").join("") + "</select></div>") + "</div>" +
    '<label style="display:flex;gap:6px;align-items:flex-start;margin:6px 0 0"><input type="checkbox"' + (P.aiNavrhy ? " checked" : "") + ' onchange="REP.profilNavrh.aiNavrhy=this.checked">' +
    '<span>Povoliť <b>✨ návrh textov</b> jazykovým modelom (Anthropic) — <span class="csub" style="margin:0">model dostane len čísla a termíny reportu s názvami oblastí z profilu, nie texty registrov, mená ani financie; zo štatistík čísla snímok s názvami položiek, skupín a mier z číselníka v tomto profile. Zapnite, len keď s tým objednávateľ súhlasí.</span></span></label>' +
    (P.bezPlanu ? '<div class="csub" style="margin:4px 0 0">Program nemá plán — profil nesie názov, tému a štatistiky. Oblasti, fázy a baseline pribudnú po nahratí plánu.</div>' : '<div class="csub" style="margin:4px 0 0">Baseline je snímka plánu, proti ktorej sa ráta sklz fázových míľnikov (strana Sklz proti baseline) — plán v MS Projecte vlastnú baseline mať nemusí. ' +
    'Cieľový termín je biznisové rozhodnutie, nie najneskorší dátum plánu — dlaždica „Dní do konca“ stojí na ňom. Polia plánu: ' + (polia || "nenašli sa") + '.</div>') + '</div>' +
    (P.bezPlanu ? "" : repSablonaHtml(P)) + repStatProfilHtml(P, pis) +
    (P.bezPlanu ? "" : '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Fázy (brány) kritickej cesty</b><div class="csub" style="margin:2px 0 6px">Míľnik patrí fáze, keď jeho názov obsahuje text (bez ohľadu na veľkosť písmen a diakritiku). Viac textov oddeľte bodkočiarkou.</div>' +
    bezFaz + (P.fazy.length ? '<table style="width:100%"><tr class="csub"><th>Kľúč</th><th>Legenda</th><th>Názov obsahuje</th><th>Len míľniky</th>' + (pis ? "<th></th>" : "") + "</tr>" + fazy + "</table>" : "") + pridaj + "</div>" +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Oblasti (dráhy)</b><div class="csub" style="margin:2px 0 6px">Oblasť je naviazaná na úlohu plánu cez jej UID — premenovanie v pláne ju neodpojí.</div>' +
    '<table style="width:100%"><tr class="csub"><th>Zobraziť</th><th>Krátky názov</th><th>Úloha v pláne</th><th>Skupina</th></tr>' + oblasti + '</table></div>') +
    (pis ? '<button class="aabtn pri" onclick="repUlozProfil()">Uložiť profil</button>' : '<div class="csub">Profil môže meniť člen tímu, nie rola Management a support.</div>');
}
// Kontrola profilu pred uložením: text chyby alebo null. Profil BEZ fáz je platný — plán bez
// opakovaných míľnikov ich nemá z čoho navrhnúť a report sa zostaví bez fázových značiek.
// Predtým prázdny zoznam padal na hláške o jedinečnom kľúči a profil sa nedal uložiť vôbec.
function repProfilChyba(P){
  const fazy = P.fazy || [];
  const bez = fazy.findIndex(f => !f.kluc);
  if (bez >= 0) return "Fáza v " + (bez + 1) + ". riadku nemá kľúč.";
  const dvakrat = fazy.find((f, i) => fazy.findIndex(g => g.kluc === f.kluc) !== i);
  if (dvakrat) return "Kľúč fázy „" + dvakrat.kluc + "“ je použitý dvakrát — každá fáza musí mať iný.";
  const bezTextu = fazy.find(f => !((f.pravidlo && f.pravidlo.obsahuje) || []).length);
  if (bezTextu) return "Fáza " + bezTextu.kluc + " potrebuje text, podľa ktorého sa jej míľniky nájdu (stĺpec Názov obsahuje).";
  return null;
}
function repProfilFazaPridaj(){
  const F = REP.profilNavrh.fazy, znacka = REP_FAZY_ZNACKY.find(z => !F.some(f => f.znacka === z));
  if (!znacka) return;
  let n = F.length + 1;
  while (F.some(f => f.kluc === "F" + n)) n++;
  F.push({ kluc: "F" + n, legenda: "", znacka, pravidlo: { obsahuje: [], lenMilniky: false } });
  repFazyReprezentant(F);
  repPrekresli();
}
function repProfilFazaOdober(i){
  const F = REP.profilNavrh.fazy;
  F.splice(i, 1);
  repFazyReprezentant(F);
  repPrekresli();
}
async function repUlozProfil(){
  const P = REP.profilNavrh;
  const chyba = repProfilChyba(P);
  if (chyba) return alert(chyba);
  try {
    REP.pracuje = "Ukladám profil…"; repPrekresli();
    const d = await b2bEdge("rep_profil_uloz", { program: REP.program.id, verzia: REP.profilVerzia, obsah: P });
    REP.profil = JSON.parse(JSON.stringify(P)); REP.profilVerzia = d.verzia; REP.pracuje = ""; REP.pohlad = "program"; REP.profilDoplneny = false;
  } catch (e) {
    if (e.stav === 409) { REP.pracuje = ""; alert("Profil medzitým uložil niekto iný. Otvorte ho znova — vaše úpravy treba zopakovať."); return repOtvorProgram(REP.program.id); }
    return repChyba(e, "Profil sa nepodarilo uložiť");
  }
  repPrekresli();
}

// ── Nový report (§10.3, R17): obdobie, súbory a porovnanie na jednej obrazovke ─
// Appka predvyplní dátum zo súboru plánu, posledné verzie vstupov a porovnanie
// s predošlým reportom; človek len skontroluje. Čo je oproti predošlému reportu
// ten istý súbor, je oranžové — nový súbor sa dá nahrať priamo tu (do R17 sa
// nový cyklus zakladal cez prompt() a ticho bral posledné súbory).
async function repNavrhStavu(planId){
  try {
    const pr = ((await repNacitajVstup(planId)) || {}).projekt || {};
    return repDatum(pr.statusDate) || repDatum(pr.currentDate) || repDatum(pr.lastSaved) || "";
  } catch (e) { console.error("Reporting: návrh stavu ku dňu", e); return ""; }
}
async function repNovyCyklus(){
  const v = repPosledny("plan"), sv = repPosledny("stat");
  if ((!v && !sv) || !REP.profil) return alert("Najprv nahrajte plán alebo štatistické dáta a nastavte profil programu.");
  try {
    REP.pracuje = "Pripravujem nový report…"; repPrekresli();
    await repObsahyVsetky();                                        // druh predošlých reportov je v ich obsahu
    const vstupy = {};
    for (const d of repDruhyVstupov()) { const x = repPosledny(d); if (x) vstupy[d] = x.id; }
    const druh = repNovyMoznyPlny() ? "plny" : "stat";
    if (druh === "stat" && !sv) { REP.pracuje = ""; repPrekresli(); return alert("Profil programu je bez oblastí a fáz z plánu — najprv ho doplňte (Nastavenie programu → Upraviť profil)."); }
    REP.novy = { druh, stav: druh === "stat" ? await repNavrhStavuStat(sv.id) : await repNavrhStavu(v.id), stavRucne: false, nazov: "", vstupy, porovnanie: "pred" };
    REP.pohlad = "novy"; REP.pracuje = "";
  } catch (e) { return repChyba(e, "Nový report sa nepodarilo pripraviť"); }
  repPrekresli();
}
// Obsah reportu, ktorý obrazovka potrebuje (predošlý report), sa dočíta na pozadí;
// chyba sa zapamätá, aby prekreslenie nespúšťalo načítanie dookola.
function repZabezpecObsah(c){
  if (!c || repObsahZCache(c)) return;
  const N = REP.obsahNacitava = REP.obsahNacitava || {};
  if (N[c.id]) return;
  N[c.id] = "nacitava";
  repObsahCyklu(c).then(() => { delete N[c.id]; repObsahHotovo(); }, e => { console.error("Reporting: obsah reportu " + c.id, e); N[c.id] = "chyba"; repObsahHotovo(); });
}
function repObsahHotovo(){
  const el = typeof document !== "undefined" && REP.pohlad === "novy" && REP.novy && document.getElementById("repNovyDalej");
  const info = el && document.getElementById("repNovyPredInfo");
  if (info) info.innerHTML = repNovyPredInfoHtml();
  if (el) el.innerHTML = repNovyDalejHtml(); else repPrekresli();
}
function repNovyPred(){ const st = repDatum(REP.novy.stav); return st ? repCyklusPred(st, null, REP.novy.druh === "stat" ? repMaStat : repMaPlan) : null; }
function repNovyPredInfoHtml(){
  const st = repDatum(REP.novy.stav), pred = repNovyPred();
  const ls = REP.novy.druh === "stat";
  return !st ? "" : pred ? (ls ? "Predošlý report so štatistikami: <b>" : "Predošlý report: <b>") + esc(repNazovSDatumom(pred)) + "</b>" : REP.cykly.length ? (ls ? "Pred týmto dátumom program report so štatistikami nemá — nový bude prvý v poradí." : "Pred týmto dátumom program " + (REP.cykly.some(c => repJeLenStat(repObsahZCache(c))) ? "úplný " : "") + "report nemá — nový bude prvý v poradí.") : "Toto bude prvý report programu.";
}
function repNovyChyba(){
  const N = REP.novy, stav = repDatum(N.stav);
  if (!stav) return "Zadajte stav ku dňu.";
  if (REP.cykly.some(c => c.stav_ku_dnu === stav)) return "Report k " + repDMR(stav) + " už existuje — otvorte ho zo zoznamu reportov.";
  if (N.druh === "stat") { if (!N.vstupy.stat) return "Vyberte súbor štatistík."; }
  else if (!N.vstupy.plan) return "Vyberte plán.";
  if (N.porovnanie !== "pred" && N.porovnanie !== "bez" && !REP.cykly.some(c => c.id === N.porovnanie && c.stav_ku_dnu < stav)) return "Report na porovnanie musí byť starší než nový report.";
  return "";
}
// Pole s dátumom sa neprekresľuje — písanie roka po číslici by stratilo kurzor.
function repNovyStav(v){
  const N = REP.novy; N.stav = v; N.stavRucne = true;
  const naz = document.getElementById("repNovyNazov");
  if (naz) naz.placeholder = "Report k " + (repDatum(v) ? repDMR(v) : "…");
  repObsahHotovo();
}
async function repNovyVstup(druh, id){
  const N = REP.novy;
  if (id) N.vstupy[druh] = id; else delete N.vstupy[druh];
  if (druh === "plan" && id && N.druh !== "stat" && !N.stavRucne) { const n = await repNavrhStavu(id); if (n) N.stav = n; }
  if (druh === "stat" && id && N.druh === "stat" && !N.stavRucne) { const n = await repNavrhStavuStat(id); if (n) N.stav = n; }
  repPrekresli();
}
function repVstupMoznostiHtml(druh, vybrany, bez){
  const moz = REP.vstupy.filter(v => v.druh === druh);
  return (bez ? '<option value="">— bez —</option>' : !vybrany ? '<option value="">— vyberte —</option>' : "") + moz.map(v => '<option value="' + esc(v.id) + '"' + (v.id === vybrany ? " selected" : "") + ">" +
    esc(repZdrojVerzie(v) + " · " + (druh === "plan" ? "stav " : "") + repDMR(repStavVstupu(v)) + (druh === "plan" ? " · nahraté " + repDMR(String(v.nahrane || "").slice(0, 10)) : "")) + "</option>").join("");
}

function repNovyHtml(){
  const N = REP.novy, st = repDatum(N.stav);
  return '<div class="rep-hlav"><div><button class="aabtn" onclick="REP.novy=null;REP.pohlad=\'program\';repPrekresli()">‹ ' + esc(REP.program.nazov) + '</button> <b style="font-size:15px;margin-left:6px">Nový report</b></div></div>' +
    '<div class="csub" style="margin:0 2px 10px">Všetko na jednej obrazovke: obdobie, súbory a s čím porovnať. Appka predvyplní, vy len skontrolujete.</div>' + repNovyDruhHtml() +
    '<section class="card rep-novy-sek" aria-labelledby="repNovyH1"><div class="rep-novy-h"><span class="rep-krok-c" aria-hidden="true">1</span><h3 id="repNovyH1">Obdobie</h3></div>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap"><div class="mfield"><label for="repNovyStav">Stav ku dňu</label><input type="date" id="repNovyStav" value="' + esc(N.stav || "") + '" onchange="repNovyStav(this.value)"></div>' +
    '<div class="mfield" style="flex:1;min-width:240px"><label for="repNovyNazov">Názov reportu</label><input id="repNovyNazov" maxlength="120" value="' + esc(N.nazov || "") + '" placeholder="' + esc("Report k " + (st ? repDMR(st) : "…")) + '" oninput="REP.novy.nazov=this.value"></div></div>' +
    '<div class="csub" style="margin:2px 0 0">' + (N.druh === "stat" ? "Návrh dátumu je posledný deň, ktorý štatistické dáta pokrývajú" : "Návrh dátumu je zo súboru plánu (dátum stavu v MS Project)") + ", nie z kalendára počítača. Prázdny názov = „Report k dátumu“.</div>" +
    '<div class="csub" id="repNovyPredInfo" style="margin:4px 0 0">' + repNovyPredInfoHtml() + "</div></section>" +
    '<div id="repNovyDalej">' + repNovyDalejHtml() + "</div>";
}
// Časť pod obdobím — prekreslí sa sama pri zmene dátumu (predošlý report závisí od neho).
function repNovyDalejHtml(){
  const N = REP.novy, st = repDatum(N.stav), pred = repNovyPred(), pis = repMozemPisat();
  repZabezpecObsah(pred);
  const ls = N.druh === "stat", Op = pred ? repObsahZCache(pred) : null, Vp = st ? (repVstupyPred(st, null, ls ? { druh: "stat" } : {}) || null) : null, predNaz = pred ? repNazovSDatumom(pred) : "";
  const predChyba = pred && (REP.obsahNacitava || {})[pred.id] === "chyba";
  let h = "";
  // 2 Súbory
  const nove = (REP.prijate || []).filter(x => x.stav === "nove" && x.subor_nazov);
  const stare = [];
  const riadky = (ls ? ["stat"] : repDruhyVstupov()).map(d => {
    const id = N.vstupy[d], v = id && REP.vstupy.find(x => x.id === id), moz = REP.vstupy.some(x => x.druh === d);
    const rovnaky = !!(v && Vp && Vp[d] === id);
    const cip = !v || !Vp ? "" : rovnaky ? '<span class="rep-vcip rep-vcip-stary">nezmenený</span>' : '<span class="rep-vcip rep-vcip-novy">nový</span>';
    if (rovnaky) stare.push(REP_DRUH_KRATKO[d]);
    return '<tr><th scope="row"><b>' + esc(REP_DRUH_KRATKO[d]) + "</b>" + (d === "plan" ? '<div class="csub" style="margin:0">MS Project</div>' : d === "register" ? '<div class="csub" style="margin:0">požiadavky, riziká, body</div>' : d === "md" ? '<div class="csub" style="margin:0">mesiace × oblasti × experti</div>' : d === "stat" ? '<div class="csub" style="margin:0">počty v čase a po položkách, aj viac súborov</div>' : "") + "</th>" +
      "<td>" + (moz ? '<select aria-label="' + esc(REP_DRUH_KRATKO[d]) + ' pre nový report" onchange="repNovyVstup(\'' + d + '\', this.value)">' + repVstupMoznostiHtml(d, id, d !== "plan" && !ls) + "</select>" : '<span class="csub" style="margin:0">— program ho zatiaľ nemá</span>') + (d === "stat" ? repStatSuboryHtml(v) : "") +
      "</td><td>" + cip + "</td>" +
      '<td style="text-align:right">' + (pis ? '<button class="aabtn" onclick="repVyberSubor(\'' + d + '\')">' + repNahratText(d, moz) + "</button>" : "") + "</td></tr>";
  }).join("");
  const rz = REP.registre.zistenia, zr = rz && rz.obsah ? rz.obsah.riadky.filter(z => z.stav !== "zrusene") : [];
  h += '<section class="card rep-novy-sek" aria-labelledby="repNovyH2"><div class="rep-novy-h"><span class="rep-krok-c" aria-hidden="true">2</span><h3 id="repNovyH2">Súbory</h3></div>' +
    (pis ? repDropHtml() : "") +
    (nove.length ? '<div class="rep-poznamka" role="note"><div style="flex:1">📥 <b>' + nove.length + " " + (nove.length === 1 ? "súbor čaká" : nove.length < 5 ? "súbory čakajú" : "súborov čaká") + " v e-maile programu</b> — " + esc(nove.map(x => x.subor_nazov).slice(0, 3).join(", ")) + (nove.length > 3 ? " …" : "") + ". Po načítaní sa použijú v tomto reporte.</div>" +
      (pis ? '<button class="aabtn pri" onclick="repPrijateNacitaj()">Načítať</button>' : "") + "</div>" : "") +
    '<div style="overflow-x:auto"><table class="rep-tab-obd rep-tab-novy"><thead><tr><th scope="col">Vstup</th><th scope="col">Použije sa</th><th scope="col">' + (pred ? "Oproti predošlému" : "") + '</th><th scope="col"><span class="rep-skryte">Akcia</span></th></tr></thead><tbody>' + riadky +
    (ls ? "" : '<tr><th scope="row"><b>Register zistení</b><div class="csub" style="margin:0">vedie sa v appke</div></th><td>aktuálny stav · ' + zr.length + " zistení, " + zr.filter(z => z.stav === "otvorene" || z.stav === "riesi").length + ' otvorených</td><td><span class="rep-vcip">zamkne sa pri uzavretí</span></td>' +
    '<td style="text-align:right"><button class="aabtn" onclick="REP.pohlad=\'zistenia\';repPrekresli()">Otvoriť</button></td></tr>') + "</tbody></table></div>" +
    (stare.length ? '<div class="rep-poznamka rep-poznamka-pozor" role="note"><div><b>' + esc(stare.join(", ")) + (stare.length === 1 ? " je ten istý súbor" : " sú tie isté súbory") + " ako v predošlom reporte.</b> Ak máte novší, nahrajte ho teraz — inak report ukáže stav z minula. Pokračovať môžete aj bez neho.</div></div>" : "") +
    (predChyba ? '<div class="csub" style="color:var(--neg)">Predošlý report sa nepodarilo načítať — porovnanie súborov nie je k dispozícii.</div>' : "") + "</section>";
  // 3 Porovnanie — report len zo štatistík má vlastnú reťaz (predošlý report so štatistikami)
  if (ls) h += repNovyStatPorHtml(N, pred); else {
  const starsie = st ? REP.cykly.filter(c => c.stav_ku_dnu < st && (!pred || c.id !== pred.id) && repMaPlan(repObsahZCache(c))) : [];
  if (N.porovnanie === "pred" && !pred) N.porovnanie = "bez";
  const iny = N.porovnanie !== "pred" && N.porovnanie !== "bez";
  const zP = N.porovnanie === "pred" ? pred : iny ? REP.cykly.find(c => c.id === N.porovnanie) : null;
  if (zP) repZabezpecObsah(zP);
  const Oz = zP ? repObsahZCache(zP) : null;
  const zap = hod => N.porovnanie === hod || (hod === "iny" && iny);
  const volba = (hod, nadpis, popis, extra) => '<label class="rep-volba' + (zap(hod) ? " on" : "") + '"><input type="radio" name="repNovyPor" value="' + hod + '"' + (zap(hod) ? " checked" : "") +
    ' onchange="repNovyPorovnanie(this.value)"><span><b>' + nadpis + "</b><br>" + '<span class="csub" style="margin:0">' + popis + "</span>" + (extra || "") + "</span></label>";
  let trend = "";
  if (Oz) {
    const pr = repPrenesPorovnanie(Oz, zP);
    trend = pr.trend ? '<div class="csub" style="margin:8px 0 0">Trend (body grafu): ' + esc(pr.trend.body.map(b => repDMR(b.stavKuDnu)).join(", ")) + " + tento report. Body sa dajú upraviť v reporte (Porovnanie a trend).</div>"
      : '<div class="csub" style="margin:8px 0 0;color:var(--neg)">Vybraný report nemá plán — porovnanie nevznikne.</div>';
  }
  const B = (REP.profil || {}).baseline, pS = st && N.vstupy.stat && N.porovnanie === "pred" ? repCyklusPred(st, null, repMaStat) : null;
  h += '<section class="card rep-novy-sek" aria-labelledby="repNovyH3"><div class="rep-novy-h"><span class="rep-krok-c" aria-hidden="true">3</span><h3 id="repNovyH3">Porovnať s</h3></div>' +
    (!pred && !starsie.length ? '<div class="csub" style="margin:0">Nie je s čím porovnať — report bude bez strán Zmeny a Zdržania. Porovnanie pribudne od druhého reportu.</div>'
      : '<div class="rep-volby" role="radiogroup" aria-label="Porovnanie">' +
        (pred ? volba("pred", "Predošlým reportom", esc(predNaz)) : "") +
        (starsie.length ? volba("iny", "Iným reportom", "vyberte zo zoznamu", iny ? '<br><select aria-label="Report na porovnanie" style="margin-top:4px" onchange="repNovyPorovnanie(this.value)">' +
          starsie.map(c => '<option value="' + esc(c.id) + '"' + (c.id === N.porovnanie ? " selected" : "") + ">" + esc(repNazovSDatumom(c)) + "</option>").join("") + "</select>" : "") : "") +
        volba("bez", "Bez porovnania", "report bez strán Zmeny a Zdržania") + "</div>" + trend) +
    (pS && (!pred || pS.id !== pred.id) ? '<div class="csub" style="margin:8px 0 0">Štatistiky sa porovnajú s reportom <b>' + esc(repNazovSDatumom(pS)) + "</b> — posledným reportom, ktorý štatistiky mal.</div>" : "") +
    '<div class="csub" style="margin:8px 0 0">Baseline programu: ' + (B && B.plan ? "<b>" + esc((B.popis || "plán") + " k " + repDMR(B.stavKuDnu)) + "</b>" : "nie je nastavená") + " — mení sa v záložke Nastavenie programu.</div></section>";
  }
  // Prenos úsudku
  if (pred && !ls) h += '<section class="card rep-novy-sek rep-novy-pren" aria-labelledby="repNovyH4"><h3 id="repNovyH4">Z reportu ' + esc(predNaz) + " sa prevezme</h3>" +
    '<div class="csub" style="margin:2px 0 0">RAG hodnotenie s komentármi, kľúčové otázky ★, poznámky k oblastiam, finančný report, výber strán a téma. V reporte budú označené „prenesené — overte“. Čísla a texty z dát sa počítajú nanovo.</div></section>';
  const ch = repNovyChyba();
  h += '<div class="rep-novy-akcie">' + (ch ? '<span class="csub" style="margin:0;color:var(--neg)" role="status">' + esc(ch) + "</span>" : "") +
    '<button class="aabtn" onclick="REP.novy=null;REP.pohlad=\'program\';repPrekresli()">Zrušiť</button>' +
    '<button class="aabtn pri" onclick="repNovyVytvor()"' + (ch || !pis ? " disabled" : "") + ">Vytvoriť report</button></div>";
  return h;
}
function repNovyPorovnanie(v){
  const N = REP.novy, st = repDatum(N.stav), pred = repNovyPred();
  if (v === "iny") { const c = N.druh === "stat" ? null : REP.cykly.find(c => st && c.stav_ku_dnu < st && (!pred || c.id !== pred.id) && repMaPlan(repObsahZCache(c))); v = c ? c.id : "bez"; }
  N.porovnanie = v;
  repObsahHotovo();
}
async function repNovyVytvor(){
  const N = REP.novy;
  if (!N) return;
  const ch = repNovyChyba();
  if (ch) return alert(ch);
  const stav = repDatum(N.stav);
  try {
    REP.pracuje = "Zakladám report…"; repPrekresli();
    const vstupy = {};
    const ls = N.druh === "stat";
    for (const [d, id] of Object.entries(N.vstupy)) if (id && (!ls || d === "stat") && REP.vstupy.some(v => v.id === id && v.druh === d)) vstupy[d] = id;
    const obsah = Object.assign({ vstupy, usudok: {}, vyber: {}, tema: REP.profil.tema || "clean" }, ls ? { druh: "stat" } : {});
    await repObsahyVsetky();
    // Z predošlého reportu prejde úsudok, ktorý trvá (★ otázky, RAG, poznámky, výber),
    // s príznakom „prenesené — overiť“; čísla a naratívy sa píšu nanovo.
    const pred = repCyklusPred(stav, null, ls ? repMaStat : repMaPlan);
    if (pred && ls) {                                               // z predošlého štatistického reportu len výber strán a téma
      const po = await repObsahCyklu(pred);
      if (repJeLenStat(po)) { if (po.vyber && Object.keys(po.vyber).length) obsah.vyber = JSON.parse(JSON.stringify(po.vyber)); if (po.tema) obsah.tema = po.tema; }
    } else if (pred) {
      const po = await repObsahCyklu(pred);
      Object.assign(obsah, repPrenesUsudok(po, pred.stav_ku_dnu));
      const bod = po.ragVysledok || (pred.stav !== "koncept" ? await repRagBodZoSnimky(pred) : null);
      const hist = repPrenesRag(po, bod);
      if (hist.length) obsah.ragHistoria = hist;
    }
    const zP = ls ? null : N.porovnanie === "pred" ? pred : N.porovnanie !== "bez" ? REP.cykly.find(c => c.id === N.porovnanie && c.stav_ku_dnu < stav) : null;
    if (zP) Object.assign(obsah, repPrenesPorovnanie(await repObsahCyklu(zP), zP));
    // štatistiky sa porovnávajú s posledným reportom, ktorý ich mal — aj keď to nie je predošlý úplný report
    const pS = vstupy.stat && N.porovnanie === "pred" ? repCyklusPred(stav, null, repMaStat) : null;
    if (pS) { const ps = repPrenesStat(await repObsahCyklu(pS), pS); if (ps) repStatPorovnanieZapis(obsah, ps); }
    const d = await b2bEdge("rep_cyklus_uloz", { program: REP.program.id, stav_ku_dnu: stav, nazov: String(N.nazov || "").trim() || "Report k " + repDMR(stav), obsah });
    REP.novy = null; REP.krok = "kontrola"; REP.cyklusPanel = null;
    await repOtvorProgram(REP.program.id);
    await repOtvorCyklus(d.id);
  } catch (e) { repChyba(e, "Report sa nepodarilo založiť"); }
}
// Výstup uzavretého reportu priamo zo zoznamu: report sa otvorí (snímka), stiahne
// a človek ostane v zozname.
async function repStiahniZoZoznamu(id, druh){
  await repOtvorCyklus(id);
  if (REP.pohlad !== "cyklus" || !REP.cyklus || REP.cyklus.id !== id) return;
  await repStiahni(druh);
  REP.pohlad = "program"; repPrekresli();
}
// Čerstvo nahratý súbor sa hneď použije tam, odkiaľ ho človek nahral: v novom
// reporte sa zaradí do tabuľky, v rozpracovanom reporte nahradí vstup (uloží sa
// s reportom tlačidlom Uložiť).
async function repPouziNahrate(vysl){
  const ok = (vysl || []).filter(v => v && v.id && v.druh && v.stav !== "chyba" && v.druh !== "zistenia");
  if (!ok.length) return;
  if (REP.pohlad === "novy" && REP.novy) {
    for (const v of ok) REP.novy.vstupy[v.druh] = v.id;
    const p = ok.find(v => v.druh === "plan");
    if (p && REP.novy.druh !== "stat" && !REP.novy.stavRucne) { const n = await repNavrhStavu(p.id); if (n) REP.novy.stav = n; }
    const sv = ok.find(v => v.druh === "stat");
    if (sv && REP.novy.druh === "stat" && !REP.novy.stavRucne) { const n = await repNavrhStavuStat(sv.id); if (n) REP.novy.stav = n; }
  } else if (REP.pohlad === "cyklus" && REP.cyklus && REP.cyklus.stav === "koncept" && !REP.verziaSnimka) {
    const O = REP.cyklusObsah; O.vstupy = O.vstupy || {};
    for (const v of ok) {
      try { await repNacitajVstup(v.id); O.vstupy[v.druh] = v.id; }
      catch (e) { console.error("Reporting: nový vstup " + v.id, e); }
    }
  } else return;
  repPrekresli();
}

async function repOtvorCyklus(id){
  const iny = !REP.cyklus || REP.cyklus.id !== id;
  try {
    REP.pracuje = "Načítavam report…"; repPrekresli();
    const d = await b2bEdge("rep_cyklus_nacitaj", { cyklus: id });
    REP.cyklus = d.cyklus; REP.cyklusObsah = d.obsah || { vstupy: {}, usudok: {}, vyber: {} };
    REP.verziaSnimka = null; REP.verziaCislo = null; REP.verziaId = null;
    if (REP.cyklus.stav !== "koncept") {
      const { data } = await sb.from("b2b_rep_cykly_verzie").select("id, cislo").eq("cyklus_id", id).order("cislo", { ascending: false }).limit(1);
      if (data && data[0]) { REP.verziaSnimka = (await b2bEdge("rep_cyklus_verzia_nacitaj", { cyklus: id, cislo: data[0].cislo })).obsah; REP.verziaCislo = data[0].cislo; REP.verziaId = data[0].id; }
    }
    const VS = repVstupyCyklu(REP.cyklusObsah);
    for (const vid of VS.vlastne) await repNacitajVstup(vid);
    // vstup porovnania, ktorý sa nedá načítať, cyklus nezhodí — v karte Porovnanie svieti
    REP.porovnanieChyba = "";
    const bp = ((REP.profil || {}).baseline || {}).plan;
    if (bp && !VS.vlastne.includes(bp) && !VS.porovnanie.includes(bp)) VS.porovnanie.push(bp);
    for (const vid of VS.porovnanie) {
      try { await repNacitajVstup(vid); }
      catch (e) { console.error("Reporting: vstup porovnania " + vid, e); REP.porovnanieChyba = (e && e.message) || String(e); }
    }
    if (iny) REP.cyklusPanel = null;
    REP.obsahCyklov[id] = { verzia: REP.cyklus.verzia, obsah: JSON.parse(JSON.stringify(REP.cyklusObsah)) };
    const kroky = REP.cyklus.stav === "koncept" ? ["kontrola", "usudok", "nahlad", "export"] : ["prehlad", "nahlad", "export"];
    REP.krok = iny || !kroky.includes(REP.krok) ? kroky[0] : REP.krok;
    REP.pohlad = "cyklus"; REP.pracuje = "";
  } catch (e) { return repChyba(e, "Report sa nepodarilo načítať"); }
  repPrekresli();
}

// Kontext reportu z obsahu cyklu (jeden zdroj pre náhľad aj súbor).
// QA kontext vzniká, keď je z čoho hodnotiť (register alebo zistenie); inak
// report nemá QA balík a nič nečaká na úsudok, ktorý nemá oporu v dátach.
function repKontextCyklu(){
  if (REP.verziaSnimka) {                                         // uzavretý cyklus = nemenná snímka
    const S = REP.verziaSnimka;
    return Object.assign({ usudok: ((S.obsah || {}).usudok) || {}, protokoly: S.protokoly || {}, qa: null, zmeny: null, trend: null, zmenyRegistrov: null, baseline: null }, S);
  }
  const O = REP.cyklusObsah, P = REP.profil, V = O.vstupy || {};
  if (repJeLenStat(O)) return repStatLenKontext(O, P, V);          // report len zo štatistík (R18 etapa 3)
  const plan = V.plan ? REP.plany[V.plan] : null;
  if (!plan || !P) return null;
  const model = repModel(plan, P, REP.cyklus.stav_ku_dnu);
  const reg = d => (V[d] && REP.plany[V[d]]) ? REP.plany[V[d]].riadky : null;
  const kontroly = repKontroly(model, plan, P, { jeSviatok: repJeSviatokFn() });
  // anotácie a číselník oblastí žijú v programe (R4) — platia pre každý cyklus a import
  const issueR = repIssueSAnotaciami(reg("issue"), repAnotPolozky("anotacie_issue"));
  const cis = REP.registre && REP.registre.ciselnik_oblasti, mapa = (cis && cis.obsah && cis.obsah.mapa) || {};
  const ct = reg("ct") ? repCtSulad(plan, P, reg("ct"), REP.cyklus.stav_ku_dnu, repAnotPolozky("anotacie_ct")) : null;
  const dep = reg("dep") ? repDepVyhodnot(reg("dep"), plan, P, ct, REP.cyklus.stav_ku_dnu, issueR) : null;
  const il = issueR ? repIssueKpi(issueR, P, REP.cyklus.stav_ku_dnu) : null;
  const rz = REP.registre && REP.registre.zistenia;
  const zistenia = rz && rz.obsah ? rz.obsah : null;
  const qa = (il || ct || dep || (zistenia && zistenia.riadky.length))
    ? repQa({ model, profil: P, il, ilRiadky: issueR, ct, dep, zistenia, usudok: O.usudok, oblastIssue: repOblastIssueFn(P, mapa), oblastPopis: repOblastIssuePopis(P, mapa), pohybOd: (O.porovnanie || {}).stavKuDnu }) : null;
  const { zmeny, trend, zmenyRegistrov } = repKontextZmien(O, P, plan, model, reg);
  if (qa) qa.ragTrend = repRagTrend(O.ragHistoria, qa.rag, REP.cyklus.stav_ku_dnu);
  const B = P.baseline, baseline = B && B.plan && REP.plany[B.plan] ? repBaseline(B, repModelBodu(B.plan, B.stavKuDnu), model, REP.cyklus.stav_ku_dnu, P) : null;
  // šablóna „analytický projekt“ (R15): vlastný model nad plánom a registrom projektu
  const an = repAnJe(P) ? repAnModel(plan, P, V.register && REP.plany[V.register] ? REP.plany[V.register] : null, REP.cyklus.stav_ku_dnu, (O.usudok || {}).cerpanie, repAnMdVolby(V.md, (O.usudok || {}).mdMesiac)) : null;
  if (an) Object.assign(an, repAnKontextZmien(O, P, an, model));   // porovnanie s minulým cyklom a trend šablóny (R16)
  // Štatistiky (R18): vlastný model nad vstupom „stat“; rez = „dáta do“ z úsudku, inak stav ku dňu
  const stat = repStatKontext(V.stat && REP.plany[V.stat] ? REP.plany[V.stat] : null, P, O.usudok, REP.cyklus.stav_ku_dnu, repJeSviatokFn(), { body: repStatBodyCyklu(O), cache: repStatPamat(V.stat) });
  const view = repView(model, { profil: P, cyklus: O, qa, zmeny, trend, zmenyRegistrov, baseline, an, stat });
  const protokoly = {};
  for (const d of ["issue", "ct", "dep"]) { const v = V[d] && REP.vstupy.find(x => x.id === V[d]); if (v) protokoly[d] = v.protokol; }
  if (V.register) { const v = REP.vstupy.find(x => x.id === V.register); if (v) protokoly.register = v.protokol; }
  if (V.stat) { const v = REP.vstupy.find(x => x.id === V.stat); if (v) protokoly.stat = v.protokol; }
  return { model, view, an, stat, kontroly, ct, dep, il, qa, zmeny, trend, zmenyRegistrov, baseline, usudok: O.usudok || {}, protokoly, registreVerzie: Object.fromEntries(["zistenia"].concat(REP_REGISTRE_PROGRAMU).map(d => [d, ((REP.registre || {})[d] || {}).verzia || 0])), tema: O.tema || P.tema || "clean" };
}

// Model staršej snímky plánu k jej vlastnému stavu ku dňu (N24: nie k dnešnému).
// Pamäť podľa vstupu, stavu a verzie profilu — prekreslenie ho nepočíta znova.
function repModelBodu(vstupId, stav){
  const plan = REP.plany[vstupId];
  if (!plan || !stav) return null;
  const k = vstupId + "|" + stav + "|" + REP.profilVerzia;
  REP.modelCache = REP.modelCache || {};
  return REP.modelCache[k] || (REP.modelCache[k] = repModel(plan, REP.profil, stav));
}
// Porovnanie (O.porovnanie) a body trendu (O.trend.body) cyklu; len snímky so
// stavom ku dňu PRED týmto cyklom.
function repKontextZmien(O, P, plan, model, reg){
  const por = O.porovnanie || {}, stav = REP.cyklus.stav_ku_dnu;
  let zmeny = null, trend = null, zmenyRegistrov = null;
  if (por.plan && REP.plany[por.plan] && por.stavKuDnu && por.stavKuDnu < stav)
    zmeny = repZmeny({ plan: REP.plany[por.plan], stavKuDnu: por.stavKuDnu, model: repModelBodu(por.plan, por.stavKuDnu), popis: por.popis }, { plan, stavKuDnu: stav, model }, P);
  // ten istý import na oboch stranách nie je porovnanie — strana by tvrdila „nič sa nezmenilo“
  const regP = d => (por[d] && por[d] !== (O.vstupy || {})[d] && REP.plany[por[d]] ? REP.plany[por[d]].riadky : null);
  if (["issue", "ct", "dep"].some(d => regP(d) && reg(d)))
    zmenyRegistrov = repZmenyRegistrov({ issue: regP("issue"), ct: regP("ct"), dep: regP("dep") }, { issue: reg("issue"), ct: reg("ct"), dep: reg("dep") });
  const body = ((O.trend || {}).body || []).filter(b => b.plan && REP.plany[b.plan] && b.stavKuDnu && b.stavKuDnu < stav)
    .map(b => ({ stavKuDnu: b.stavKuDnu, popis: b.popis || "", model: repModelBodu(b.plan, b.stavKuDnu) }));
  if (body.length) trend = repTrend(body.concat([{ stavKuDnu: stav, popis: "tento cyklus", model }]), P);
  return { zmeny, trend, zmenyRegistrov };
}
// Body štatistík reportu (R18 etapa 2): report vybraný na porovnanie (por.stat,
// „dáta do“ por.statDo, jeho stav ku dňu por.statStav) a body trendu, ktoré nesú
// vlastný vstup štatistík. Jeden report = jeden bod (podľa stavu ku dňu).
function repStatBodyCyklu(O){
  const por = O.porovnanie || {}, V = O.vstupy || {}, out = [];
  const pridaj = (id, stav, rez, popis, pred) => {
    if (!id || !stav || !REP.plany[id]) return;
    const b = out.find(x => x.stavKuDnu === stav);
    if (b) { if (pred) b.pred = true; return; }
    out.push({ id, obsah: REP.plany[id], stavKuDnu: stav, rez: repDatum(rez) || stav, popis: popis || "", tenIsty: id === V.stat, pred: !!pred });
  };
  pridaj(por.stat, por.statStav || por.stavKuDnu, por.statDo, por.popis, true);
  for (const b of repStatBodyObsahu(O)) pridaj(b.stat, b.stavKuDnu, b.statDo, b.popis, false);
  return out;
}
// Pamäť modelov bodov: platí, kým sa nezmení profil ani vstup štatistík reportu
// (automatický návrh nastavenia sa odvodzuje z neho).
function repStatPamat(vstup){
  const k = REP.profilVerzia + "|" + (vstup || "");
  if (!REP.statPamat || REP.statPamat.k !== k) REP.statPamat = { k, m: {} };
  return REP.statPamat.m;
}
// Všetky vstupy, ktoré cyklus potrebuje načítať (vlastné, porovnanie, trend).
function repVstupyCyklu(O){
  const por = O.porovnanie || {}, s = new Set(Object.values(O.vstupy || {}));
  const dalsie = new Set([por.plan, por.issue, por.ct, por.dep, por.register, por.md, por.stat].concat(((O.trend || {}).body || []).flatMap(b => [b.plan, b.register, b.md, b.stat])).concat(((O.trend || {}).statBody || []).map(b => b.stat)).filter(Boolean));
  return { vlastne: [...s], porovnanie: [...dalsie].filter(id => !s.has(id)) };
}

function repCyklusHtml(){
  const c = REP.cyklus, kon = c.stav === "koncept", pis = kon && repMozemPisat();
  if (REP.krok === "vstupy") { REP.krok = "kontrola"; REP.cyklusPanel = "subory"; }
  if (kon && REP.krok === "prehlad") REP.krok = "kontrola";
  if (!kon && (REP.krok === "kontrola" || REP.krok === "usudok")) REP.krok = "prehlad";
  const krok = (k, n) => '<button class="aabtn' + (REP.krok === k ? " pri" : "") + '" onclick="REP.krok=\'' + k + '\';repPrekresli()">' + n + '</button>';
  const hlav = '<div class="rep-hlav"><div class="rep-obd-hl"><button class="aabtn" onclick="repOdidZCyklu()">‹ ' + esc(REP.program.nazov) + "</button>" +
    '<span class="rep-obd-nav">' + repListovanieHtml(c, -1) + '<b class="rep-obd-nazov">' + esc(repNazovCyklu(c)) + "</b>" + repListovanieHtml(c, 1) + "</span>" +
    '<span class="rep-stav rep-stav-' + esc(c.stav) + '">' + esc(repStavCyklText(c)) + "</span></div>" +
    '<div style="display:flex;gap:6px">' + (pis ? '<button class="aabtn" onclick="repUlozCyklus()">Uložiť</button>' : "") +
    (!kon && repMozemPisat() ? '<button class="aabtn" onclick="repOtvorZnova()">Znova otvoriť</button>' : "") +
    (repJeUzky() ? "" : '<button class="aabtn" onclick="repOverlayOtvor()" title="Náhľad reportu cez celú obrazovku">⛶ Náhľad</button>') + '</div></div>';
  if (repJeUzky()) return hlav + repMobilPrehladHtml();
  const pas = (!kon && REP.krok === "prehlad" ? "" : repCyklusPasHtml(pis)) + (!kon && REP.krok === "prehlad" ? "" : REP.cyklusPanel === "subory" ? repCyklusSuboryHtml(pis) : REP.cyklusPanel === "porovnanie" ? repCyklusPanelHtml("Porovnanie a trend", repJeLenStat(REP.cyklusObsah) ? repStatLenPorovnanieHtml() : repPorovnanieHtml()) : "");
  const kroky = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 2px 10px">' + (kon ? krok("kontrola", "1 Kontrola dát") + krok("usudok", "2 Úsudok") + krok("nahlad", "3 Náhľad a výber") + krok("export", "4 Export")
      : krok("prehlad", "Prehľad obdobia") + krok("nahlad", "Náhľad strán") + krok("export", "Export a Výstupy projektu")) +
    (kon ? '<button class="aabtn' + (REP.pomoc ? " pri" : "") + '" style="margin-left:auto" onclick="REP.pomoc=!REP.pomoc;repPrekresli()">? Čo tu robiť</button>' : "") + '</div>';
  let K;
  try { K = repKontextCyklu(); } catch (e) { console.error(e); return hlav + pas + '<div class="card" style="padding:12px;border-color:var(--neg)">Report sa nedá zostaviť: ' + esc(e.message) + '</div>'; }
  if (!K) return hlav + pas + kroky + '<div class="aempty">' + (repJeLenStat(REP.cyklusObsah) ? "Report nemá štatistické dáta alebo program nemá profil" + (pis ? " — vyberte súbor štatistík cez Zmeniť súbory vyššie." : ".") : "Report nemá plán alebo program nemá profil" + (pis ? " — vyberte plán cez Zmeniť súbory vyššie." : ".")) + "</div>";
  const telo = REP.krok === "prehlad" ? repObdobieHtml(K) : REP.krok === "kontrola" ? repKrokKontrola(K) : REP.krok === "usudok" ? repKrokUsudok(K) : REP.krok === "export" ? repKrokExport(K) : repKrokNahlad(K);
  return hlav + pas + kroky + (kon ? repPripravenostCyklusHtml(K) + repPomocHtml() : "") + telo;
}
// Pás nad krokmi: z akých súborov report vznikol a s čím sa porovnáva. Zelený
// čip = iný súbor než v predošlom reporte, oranžový = ten istý.
function repCyklusPasHtml(pis){
  const c = REP.cyklus, O = REP.cyklusObsah || {}, V = O.vstupy || {}, por = O.porovnanie || {}, ls = repJeLenStat(O);
  const nT = ls ? repStatBodyObsahu(O).filter(b => b.stavKuDnu < c.stav_ku_dnu).length : ((O.trend || {}).body || []).length;
  const cipy = repCipyVstupovHtml(V, repVstupyPred(c.stav_ku_dnu, c.id, O));
  const btn = (k, n) => '<button class="aabtn' + (REP.cyklusPanel === k ? " pri" : "") + '" aria-expanded="' + (REP.cyklusPanel === k) + '" onclick="REP.cyklusPanel=REP.cyklusPanel===\'' + k + '\'?null:\'' + k + '\';repPrekresli()">' + n + "</button>";
  const s = ls ? (por.stat ? "Porovnáva sa s reportom k <b>" + esc(repDMR(por.statStav || por.stavKuDnu)) + "</b>" : "Bez porovnania") : por.plan ? "Porovnáva sa s: <b>" + esc(repPorovnaniePopis(por)) + "</b>" : "Bez porovnania";
  return '<div class="card rep-pas"><div style="flex:1;min-width:240px"><b>Súbory reportu</b>' + (ls ? (V.stat ? ' <span class="rep-vcip">len štatistiky</span>' : ' <span style="color:var(--neg)">· chýba súbor štatistík</span>') : !V.plan ? ' <span style="color:var(--neg)">· chýba plán</span>' : "") +
    '<div class="rep-vcipy">' + (cipy || '<span class="csub" style="margin:0">žiadne</span>') + "</div>" +
    '<div class="csub" style="margin:4px 0 0">' + s + (nT ? (ls ? " · vývoj " : " · trend ") + nT + " " + (nT === 1 ? "bod" : nT < 5 ? "body" : "bodov") + " + tento report" : "") + "</div></div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + btn("subory", pis ? "Zmeniť súbory" : "Súbory") + btn("porovnanie", "Porovnanie a trend") + "</div></div>";
}
function repCyklusPanelHtml(nadpis, telo){
  return '<div class="rep-panel"><div class="rep-panel-h"><b>' + esc(nadpis) + '</b><button class="aabtn" onclick="REP.cyklusPanel=null;repPrekresli()">Zavrieť</button></div>' + telo + "</div>";
}
function repCyklusSuboryHtml(pis){
  const V = (REP.cyklusObsah || {}).vstupy || {};
  const vyber = pis ? '<div class="card" style="padding:10px 14px"><div class="csub" style="margin:0 0 6px">Iná verzia zo zoznamu alebo novší súbor sa v reporte použije hneď; zmenu potvrďte tlačidlom <b>Uložiť</b>. Register zistení sa vedie v appke — report berie jeho aktuálny stav a uzavretie ho zamkne do snímky.</div>' +
    '<div style="overflow-x:auto"><table class="rep-tab-obd rep-tab-novy"><tbody>' + (repJeLenStat(REP.cyklusObsah) ? ["stat"] : repDruhyVstupov()).map(d => {
      const moz = REP.vstupy.some(x => x.druh === d);
      return '<tr><th scope="row"><b>' + esc(REP_DRUH_KRATKO[d]) + "</b></th><td>" + (moz ? '<select aria-label="' + esc(REP_DRUH_KRATKO[d]) + ' v tomto reporte" onchange="repVyberVstup(\'' + d + '\', this.value)">' + repVstupMoznostiHtml(d, V[d], d !== "plan" && !repJeLenStat(REP.cyklusObsah)) + "</select>" : '<span class="csub" style="margin:0">— program ho zatiaľ nemá</span>') + (d === "stat" ? repStatSuboryHtml(REP.vstupy.find(x => x.id === V[d])) : "") + "</td>" +
        '<td style="text-align:right"><button class="aabtn" onclick="repVyberSubor(\'' + d + '\')">' + repNahratText(d, moz) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" + repSuborInputHtml() + "</div>" : "";
  return repCyklusPanelHtml("Súbory reportu", vyber + (repVstupyPouziteHtml() || '<div class="csub">Report zatiaľ nemá súbory.</div>'));
}
// ═══ Obdobie (R17, fáza 2): listovanie ‹ › medzi reportmi a prehľad uzavretého ═══
// Uzavretý report sa otvára stránkou obdobia: výstupy na stiahnutie, čo sa zmenilo
// oproti porovnávanému reportu (zo snímky — čísla sedia s tým, čo sa odoslalo),
// súbory, z ktorých vznikol, a náhľad. Kroky Náhľad a Export ostávajú pre detail.
// Porovnanie obsahu bez prázdnych objektov a polí: render dopĺňa „usudok: {}“
// a podobne, to nie je zmena, ktorú treba uložiť.
function repKanon(x){
  if (Array.isArray(x)) return x.map(repKanon);
  if (!x || typeof x !== "object") return x;
  const o = {};
  for (const k of Object.keys(x).sort()) {
    const v = repKanon(x[k]);
    if (v === undefined || (v && typeof v === "object" && !Object.keys(v).length)) continue;
    o[k] = v;
  }
  return o;
}
function repCyklusZmeneny(){
  const c = REP.cyklus, m = c && REP.obsahCyklov[c.id];
  if (!c || c.stav !== "koncept" || REP.verziaSnimka || !m || !REP.cyklusObsah) return false;
  return JSON.stringify(repKanon(REP.cyklusObsah)) !== JSON.stringify(repKanon(m.obsah));
}
function repMozemOdist(){ return !repCyklusZmeneny() || confirm("Report má neuložené zmeny. Odísť bez uloženia?"); }
function repOdidZCyklu(){ if (repMozemOdist()) { REP.pohlad = "program"; repPrekresli(); } }
function repChodNaCyklus(id){ if (repMozemOdist()) repOtvorCyklus(id); }
// Susedné reporty podľa stavu ku dňu (nie podľa založenia).
function repSusedia(c){
  const zoz = (REP.cykly || []).slice().sort((a, b) => (a.stav_ku_dnu < b.stav_ku_dnu ? -1 : a.stav_ku_dnu > b.stav_ku_dnu ? 1 : 0)), i = zoz.findIndex(x => x.id === c.id);
  return { pred: i > 0 ? zoz[i - 1] : null, po: i >= 0 && i < zoz.length - 1 ? zoz[i + 1] : null };
}
function repListovanieHtml(c, smer){
  const S = repSusedia(c), x = smer < 0 ? S.pred : S.po;
  if (!x) return '<button class="aabtn rep-list" disabled aria-label="' + (smer < 0 ? "Starší report nie je" : "Novší report nie je") + '">' + (smer < 0 ? "‹" : "›") + "</button>";
  const popis = (smer < 0 ? "Predošlý report: " : "Nasledujúci report: ") + repNazovSDatumom(x);
  return '<button class="aabtn rep-list" title="' + esc(popis) + '" aria-label="' + esc(popis) + '" onclick="repChodNaCyklus(\'' + esc(x.id) + '\')">' + (smer < 0 ? "‹ " : "") + esc(repDMR(x.stav_ku_dnu)) + (smer > 0 ? " ›" : "") + "</button>";
}
function repStavCyklText(c){
  return c.stav === "koncept" ? "koncept · verzia " + c.verzia : (REP_STAV_CYKLU[c.stav] || c.stav) + (c.upravene ? " " + repDMR(String(c.upravene).slice(0, 10)) : "") + " · verzia " + c.verzia;
}

function repObdobieHtml(K){
  const c = REP.cyklus;
  return '<div class="csub" style="margin:0 2px 10px">Stav ku dňu <b>' + esc(repDMR(c.stav_ku_dnu)) + "</b>. Uzavretý report sa nemení — toto je presne to, čo sa vtedy odoslalo" +
    (REP.verziaSnimka ? "" : " (report je zo starších verzií appky bez snímky — počíta sa z jeho súborov)") + ". Zmena znamená Znova otvoriť a novú verziu.</div>" +
    '<div class="rep-obd-grid"><div>' + repObdobieVystupyHtml(K) + (K.lenStat ? repStatLenZmenyHtml(K) : repObdobieZmenyHtml(K)) + "</div><div>" + (repVstupyPouziteHtml() || "") + repObdobieNahladHtml(K) + "</div></div>";
}
function repObdobieVystupyHtml(K){
  const Lr = repLayout(K.view, K.tema, null, { balik: "roadmapa" }), Lq = repLayout(K.view, K.tema, null, { balik: "qa" });
  const chyby = Lr.problemy.length + Lq.problemy.length, qa = Lq.strany.length > 0, uz = repVystupyVerzie();
  const btn = (druh, text, pri, dis) => '<button class="aabtn' + (pri ? " pri" : "") + '"' + (dis ? " disabled" : "") + ' onclick="repStiahni(\'' + druh + '\')">' + text + "</button>";
  return '<section class="card rep-obd-k" aria-labelledby="repObdVys"><h3 id="repObdVys">Výstupy</h3><div class="rep-obd-btn">' +
    btn("roadmapa", "⬇ " + esc(repHlavnyNazov(K)) + " (PPTX)", true, chyby || !Lr.strany.length) +
    (qa ? btn("qa", "⬇ QA report (PPTX)", false, chyby) : "") + (!K.lenStat && repStatStrany(K).strany.length ? btn("statistiky", "⬇ Štatistiky (PPTX)", false, chyby) : "") + btn("pdf", "⬇ PDF", false, chyby) + btn("xlsx", "⬇ Dáta (XLSX)", false, false) +
    '<button class="aabtn"' + (chyby ? " disabled" : "") + ' onclick="repStiahniEml()" title="Koncept e-mailu so súhrnom a prílohami — prílohy vyberiete v časti Export">✉ E-mail (.eml)</button></div>' +
    '<div class="csub" style="margin:8px 0 0">' + (chyby ? '<span style="color:var(--neg)">' + chyby + " problémov rozloženia — obrazové výstupy sú zablokované.</span> " : "") +
    (uz.length ? "Vo Výstupoch projektu: <b>" + esc(uz.map(v => v.cislo + " " + v.nazov).join(" · ")) + "</b>"
      : REP.verziaSnimka && repMozemPisat() ? 'Do Výstupov projektu ešte neuložené — <button type="button" class="rep-odkaz" onclick="REP.krok=\'export\';repPrekresli()">uložiť v časti Export</button>.' : "") + "</div></section>";
}
function repObdobieZmenyHtml(K){
  const Z = K.zmeny, R = K.zmenyRegistrov, por = (REP.cyklusObsah || {}).porovnanie || {};
  const c = REP.cyklus, predId = (por.cyklus && (REP.cykly || []).some(x => x.id === por.cyklus) && por.cyklus) || ((repCyklusPred(c.stav_ku_dnu, c.id) || {}).id);
  const ine = predId ? '<button class="aabtn" style="margin-top:8px" onclick="repPorovnanieOtvor(\'' + esc(predId) + "', '" + esc(c.id) + '\')">Porovnať s iným obdobím</button>' : "";
  if (!Z) return '<section class="card rep-obd-k" aria-labelledby="repObdZm"><h3 id="repObdZm">Čo sa zmenilo</h3><div class="csub" style="margin:0">Report nemal porovnanie so starším obdobím — strany Zmeny a Zdržania v ňom nie sú.</div>' + ine + "</section>";
  const s = Z.sumar, r = [], zn = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
  const pP = Math.round(s.postupPred), pT = Math.round(s.postupTeraz);
  r.push([zn(pT - pP) + " p. b.", "postup programu (" + pP + " % → " + pT + " %)", pT > pP ? "lepsie" : pT < pP ? "horsie" : ""]);
  const naj = Z.posuny.filter(x => x.dni > 0).sort((a, b) => b.dni - a.dni)[0];
  if (s.posunute) r.push([s.posunute, repSk(s.posunute, "míľnik sa posunul", "míľniky sa posunuli", "míľnikov sa posunulo") + " neskôr" + (naj ? " — najviac „" + naj.nazov + "“ o " + naj.dni + " " + repSk(naj.dni, "deň", "dni", "dní") : ""), "horsie"]);
  if (s.uvolnene) r.push([s.uvolnene, repSk(s.uvolnene, "míľnik sa posunul", "míľniky sa posunuli", "míľnikov sa posunulo") + " skôr", ""]);
  if (s.novoOneskorene) r.push([s.novoOneskorene, repSk(s.novoOneskorene, "míľnik je", "míľniky sú", "míľnikov je") + " novo po termíne", "horsie"]);
  if (s.dokoncene) r.push([s.dokoncene, repSk(s.dokoncene, "míľnik dokončený", "míľniky dokončené", "míľnikov dokončených"), "lepsie"]);
  if (Z.rozsah && (Z.rozsah.pridane || Z.rozsah.odobrate)) r.push(["+" + Z.rozsah.pridane + " / −" + Z.rozsah.odobrate, "úloh v pláne pribudlo / ubudlo", ""]);
  if (R && R.sumar) {
    const q = R.sumar;
    if (q.noveIssue || q.uzavrete) r.push(["+" + q.noveIssue + " / −" + q.uzavrete, "problémy nové / uzavreté (Issue Log)", ""]);
    if (q.zavazky) r.push([q.zavazky, repSk(q.zavazky, "zmena", "zmeny", "zmien") + " v záväzkoch", ""]);
    if (q.zavislosti) r.push([q.zavislosti, repSk(q.zavislosti, "zmena", "zmeny", "zmien") + " v závislostiach", ""]);
  }
  return '<section class="card rep-obd-k" aria-labelledby="repObdZm"><h3 id="repObdZm">Čo sa zmenilo od ' + esc(repDMR(Z.pred.stavKuDnu)) + "</h3>" +
    '<div class="csub" style="margin:0 0 6px">Porovnanie s: ' + esc(repPorovnaniePopis(por)) + " — tie isté čísla ako strany Zmeny a Zdržania v reporte.</div>" +
    r.map(x => '<div class="rep-obd-zm"><b class="' + (x[2] ? "rep-" + x[2] : "") + '">' + esc(String(x[0])) + "</b><span>" + esc(x[1]) + "</span></div>").join("") +
    (s.posunute + s.uvolnene + s.novoOneskorene + s.dokoncene === 0 && pT === pP ? '<div class="csub" style="margin:4px 0 0">Bez podstatnej zmeny v míľnikoch.</div>' : "") + ine + "</section>";
}
function repObdobieNahladHtml(K){
  const L = repLayout(K.view, K.tema, null, { balik: "roadmapa" }), nq = repLayout(K.view, K.tema, null, { balik: "qa" }).strany.length;
  const mini = L.strany.slice(0, 3).map(st => '<button type="button" class="rep-obd-mini" onclick="repOverlayOtvor()" aria-label="' + esc("Otvoriť náhľad — " + (st.nadpis || st.kluc)) + '">' +
    repSvgStrana(L, st).replace("<svg ", '<svg aria-hidden="true" style="display:block;width:100%;height:auto" ') + "</button>").join("");
  return '<section class="card rep-obd-k" aria-labelledby="repObdNah"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 id="repObdNah">Náhľad · ' + L.strany.length + " strán" + (nq ? " + QA " + nq : "") + "</h3>" +
    '<button class="aabtn" onclick="repOverlayOtvor()">⛶ Otvoriť</button></div>' + (mini ? '<div class="rep-obd-minis">' + mini + "</div>" : '<div class="csub">Report nemá strany.</div>') + "</section>";
}

// ═══ Porovnanie dvoch období (R17, fáza 3) ═══════════════════════════
// Ľubovoľná dvojica reportov programu. Ukazovatele uzavretého reportu sú zo
// snímky (presne to, čo sa odoslalo); posuny míľnikov a zmeny v registroch sa
// počítajú z plánov a registrov oboch období tými istými funkciami ako strany
// Zmeny a Zdržania v reporte (repZmeny, repZmenyRegistrov).
async function repObdobieKontext(c){
  const kluc = repObdobieKluc(c);
  if (REP.obdobia[kluc]) return REP.obdobia[kluc];
  const O = await repObsahCyklu(c), V = O.vstupy || {}, P = REP.profil, stav = c.stav_ku_dnu;
  let S = null;
  if (c.stav !== "koncept") {
    const { data, error } = await sb.from("b2b_rep_cykly_verzie").select("id, cislo").eq("cyklus_id", c.id).order("cislo", { ascending: false }).limit(1);
    if (error) throw error;
    if (data && data[0]) S = (await b2bEdge("rep_cyklus_verzia_nacitaj", { cyklus: c.id, cislo: data[0].cislo })).obsah || null;
  }
  const reg = {};
  for (const d of ["plan", "issue", "ct", "dep", "register", "md"]) reg[d] = V[d] ? await repNacitajVstup(V[d]) : null;
  const plan = reg.plan, model = S && S.model ? S.model : plan && P ? repModelBodu(V.plan, stav) : null;
  let il = S ? S.il || null : null, ct = S ? S.ct || null : null, dep = S ? S.dep || null : null;
  if (!S && plan && P) {
    const issueR = reg.issue ? repIssueSAnotaciami(reg.issue.riadky, repAnotPolozky("anotacie_issue")) : null;
    il = issueR ? repIssueKpi(issueR, P, stav) : null;
    ct = reg.ct ? repCtSulad(plan, P, reg.ct.riadky, stav, repAnotPolozky("anotacie_ct")) : null;
    dep = reg.dep ? repDepVyhodnot(reg.dep.riadky, plan, P, ct, stav, issueR) : null;
  }
  const an = repAnJe(P) && plan ? repAnModel(plan, P, reg.register, stav, (O.usudok || {}).cerpanie, reg.md ? { data: reg.md, mesiac: (O.usudok || {}).mdMesiac } : null) : null;
  return (REP.obdobia[kluc] = { c, V, snimka: !!S, plan, reg, model, il, ct, dep, an });
}
function repObdobieKluc(c){ return c ? c.id + "|" + c.verzia + "|" + REP.profilVerzia : ""; }
// Predvolená dvojica: najnovší uzavretý report a ten pred ním.
function repPorovnanieVychodzie(){
  const zoz = (REP.cykly || []).slice().sort((a, b) => (a.stav_ku_dnu < b.stav_ku_dnu ? 1 : -1));
  const b = zoz.find(c => c.stav !== "koncept") || zoz[0], a = b && zoz.find(c => c.stav_ku_dnu < b.stav_ku_dnu);
  return { a: a ? a.id : null, b: b ? b.id : null };
}
function repPorovnanieOtvor(aId, bId){
  if (!repMozemOdist()) return;
  REP.porovnanie = { a: aId, b: bId, zoznam: false };
  REP.pohlad = "program"; REP.programTab = "porovnanie"; repPrekresli();
}
// Výber sa radí podľa stavu ku dňu — vľavo vždy staršie obdobie, nech popisy sedia.
function repPorovnanieVyber(strana, id){
  const P = REP.porovnanie, d = x => ((REP.cykly || []).find(c => c.id === x) || {}).stav_ku_dnu || "";
  P[strana] = id;
  if (d(P.a) > d(P.b)) [P.a, P.b] = [P.b, P.a];
  repPrekresli();
}
// Načítanie oboch období na pozadí; chyba sa pamätá pre dvojicu, aby prekreslenie
// nespúšťalo načítanie dookola (Skúsiť znova ju zmaže).
function repPorovnanieNacitaj(A, B){
  const P = REP.porovnanie, k = repObdobieKluc(A) + "~" + repObdobieKluc(B);
  if (P.nacitava === k || P.chybaKluc === k) return;
  P.nacitava = k;
  Promise.all([repObdobieKontext(A), repObdobieKontext(B)])
    .then(() => { if (P.nacitava === k) P.nacitava = null; },
      e => { console.error("Reporting: porovnanie období", e); if (P.nacitava === k) P.nacitava = null; P.chybaKluc = k; P.chyba = (e && e.message) || String(e); })
    .then(() => { if (REP.pohlad === "program" && REP.programTab === "porovnanie" && REP.porovnanie === P) repPrekresli(); });
}
function repPorovnanieZnova(){ const P = REP.porovnanie; P.chybaKluc = null; P.chyba = ""; repPrekresli(); }

function repPorovnanieTabHtml(){
  const cykly = (REP.cykly || []).slice().sort((a, b) => (a.stav_ku_dnu < b.stav_ku_dnu ? 1 : -1));
  if (cykly.length < 2) return '<div class="aempty">Porovnanie potrebuje aspoň dva reporty. ' + (cykly.length ? "Program má zatiaľ jeden." : "Program zatiaľ nemá žiadny.") + "</div>";
  if (!REP.porovnanie) REP.porovnanie = Object.assign(repPorovnanieVychodzie(), { zoznam: false });
  const P = REP.porovnanie;
  if (!cykly.some(c => c.id === P.a) || !cykly.some(c => c.id === P.b)) Object.assign(P, repPorovnanieVychodzie());
  const dt = x => cykly.find(c => c.id === x).stav_ku_dnu;
  if (dt(P.a) > dt(P.b)) [P.a, P.b] = [P.b, P.a];
  const opt = sel => cykly.map(c => '<option value="' + esc(c.id) + '"' + (c.id === sel ? " selected" : "") + ">" + esc(repNazovSDatumom(c) + (c.stav === "koncept" ? " · koncept" : "")) + "</option>").join("");
  let h = '<div class="rep-por-vyber"><div class="mfield"><label for="repPorA">Staršie obdobie</label><select id="repPorA" onchange="repPorovnanieVyber(\'a\', this.value)">' + opt(P.a) + "</select></div>" +
    '<span aria-hidden="true" class="rep-por-sip">→</span>' +
    '<div class="mfield"><label for="repPorB">Novšie obdobie</label><select id="repPorB" onchange="repPorovnanieVyber(\'b\', this.value)">' + opt(P.b) + "</select></div>" +
    '<span class="csub" style="margin:0 0 10px">Uzavreté reporty sa porovnávajú zo snímky — čísla sedia s tým, čo sa odoslalo.</span></div>';
  const A = cykly.find(c => c.id === P.a), B = cykly.find(c => c.id === P.b);
  if (A.id === B.id) return h + '<div class="aempty">Vyberte dve rôzne obdobia.</div>';
  const kA = REP.obdobia[repObdobieKluc(A)], kB = REP.obdobia[repObdobieKluc(B)];
  if (!kA || !kB) {
    repPorovnanieNacitaj(A, B);
    if (P.chyba && P.chybaKluc === repObdobieKluc(A) + "~" + repObdobieKluc(B)) return h + '<div class="card" style="padding:12px 14px;border-color:var(--neg)"><b style="color:var(--neg)">Obdobia sa nepodarilo načítať</b><div class="csub" style="margin:4px 0 8px">' + esc(P.chyba) + '</div><button class="aabtn" onclick="repPorovnanieZnova()">Skúsiť znova</button></div>';
    return h + '<div class="aempty">Načítavam obe obdobia…</div>';
  }
  const nA = repNazovCyklu(A), nB = repNazovCyklu(B);
  const kon = [A, B].filter(c => c.stav === "koncept");
  if (kon.length) h += '<div class="rep-poznamka" role="note"><div>' + esc(kon.map(repNazovCyklu).join(" a ")) + (kon.length > 1 ? " sú rozpracované" : " je rozpracovaný") + " — čísla sú z posledného uloženia a ešte sa môžu zmeniť.</div></div>";
  h += repPorovnanieUkazovateleHtml(kA, kB, nA, nB);
  let Z = null, R = null;
  try {
    if (kA.plan && kB.plan && kA.model && kB.model && REP.profil)
      Z = repZmeny({ plan: kA.plan, stavKuDnu: A.stav_ku_dnu, model: kA.model, popis: nA }, { plan: kB.plan, stavKuDnu: B.stav_ku_dnu, model: kB.model }, REP.profil);
    // ten istý import na oboch stranách nie je porovnanie (ako v repKontextZmien)
    const rr = (k, d) => (k.reg[d] && kA.V[d] !== kB.V[d] ? k.reg[d].riadky : null);
    const ra = { issue: rr(kA, "issue"), ct: rr(kA, "ct"), dep: rr(kA, "dep") }, rb = { issue: rr(kB, "issue"), ct: rr(kB, "ct"), dep: rr(kB, "dep") };
    if (["issue", "ct", "dep"].some(d => ra[d] && rb[d])) R = repZmenyRegistrov(ra, rb);
  } catch (e) { console.error("Reporting: porovnanie", e); h += '<div class="card" style="padding:10px 14px;border-color:var(--neg)">Porovnanie sa nedá vypočítať: ' + esc(e.message) + "</div>"; }
  h += '<div class="rep-obd-grid"><div>' + repPorovnanieMilnikyHtml(Z, kA, kB) + "</div><div>" + repPorovnanieRegistreHtml(R, kA, kB) + "</div></div>";
  h += '<section class="card rep-obd-k" aria-labelledby="repPorSub"><h3 id="repPorSub">Súbory oboch období</h3><div class="rep-por-sub">' + [kA, kB].map(k =>
    '<div><b>' + esc(repNazovSDatumom(k.c)) + '</b><div class="rep-vcipy">' + (repCipyVstupovHtml(k.V) || '<span class="csub" style="margin:0">bez súborov</span>') + "</div>" +
    '<button class="aabtn" style="margin-top:8px" onclick="repOtvorCyklus(\'' + esc(k.c.id) + '\')">Otvoriť report</button></div>').join("") + "</div></section>" +
    '<div class="csub" style="margin:0 2px 20px">Posuny míľnikov a zmeny v registroch sa počítajú z plánov a registrov oboch období rovnako ako strany Zmeny a Zdržania v reporte — tu sa dá vybrať ľubovoľná dvojica. Pri susedných obdobiach sú to tie isté čísla.</div>';
  return h;
}
function repPorovnanieUkazovateleHtml(kA, kB, nA, nB){
  // [popis, hodnota(k), smer: +1 viac = lepšie, −1 menej = lepšie, 0 neutrálne, percento?]
  const g = (k, f) => { try { const v = f(k); return v == null || Number.isNaN(v) ? null : v; } catch (e) { return null; } };
  const R = [["Postup programu", k => k.model.program.pct, 1, true], ["Oblasti s oneskoreným míľnikom", k => k.model.pocty.oneskorene, -1], ["Dokončené oblasti", k => k.model.pocty.hotove, 1],
    ["Úlohy v pláne", k => k.model.pocty.ulohy, 0], ["Aktívne problémy (Issue Log)", k => k.il.aktivne, -1], ["Kritické problémy", k => k.il.kriticke, -1], ["Problémy po termíne", k => k.il.poTermine, -1],
    ["Záväzky po termíne", k => k.ct.pocty.PO_TERMINE, -1], ["Splnené záväzky", k => k.ct.pocty.SPLNENE, 1], ["Aktívne závislosti", k => k.dep.kpi.aktivne, 0], ["Závislosti blokujúce míľnik", k => k.dep.kpi.blokujuce, -1],
    ["Prijaté dátové požiadavky", k => k.an.pocty.dpPrijate, 1], ["Overené hypotézy", k => k.an.pocty.hypOverene, 1], ["Akceptované výstupy", k => k.an.pocty.vystAkcept, 1],
    ["Otvorené riziká", k => k.an.pocty.riz, -1], ["Otvorené body", k => k.an.pocty.body, -1]];
  const riadky = R.map(([n, f, smer, pct]) => {
    const a = g(kA, f), b = g(kB, f);
    if (a == null && b == null) return "";
    const ra = a == null ? null : pct ? Math.round(a) : a, rb = b == null ? null : pct ? Math.round(b) : b;
    const d = ra != null && rb != null ? rb - ra : null, tr = d == null || !d || !smer ? "" : d * smer > 0 ? "rep-lepsie" : "rep-horsie";
    const fmt = v => (v == null ? "—" : v + (pct ? " %" : ""));
    return "<tr><th scope=\"row\">" + esc(n) + '</th><td class="c">' + fmt(ra) + '</td><td class="c">' + fmt(rb) + '</td><td class="c ' + tr + '">' + (d == null ? "—" : !d ? "0" : (d > 0 ? "+" : "−") + Math.abs(d) + (pct ? " p. b." : "")) + "</td></tr>";
  }).join("");
  return '<section class="card rep-obd-k" aria-labelledby="repPorUk"><h3 id="repPorUk">Ukazovatele</h3><div style="overflow-x:auto"><table class="rep-tab-obd rep-por-tab"><thead><tr><th scope="col">Ukazovateľ</th><th scope="col" class="c">' + esc(nA) + '</th><th scope="col" class="c">' + esc(nB) + '</th><th scope="col" class="c">Zmena</th></tr></thead><tbody>' +
    (riadky || '<tr><td colspan="4" class="csub">Obdobia nemajú spoločné ukazovatele.</td></tr>') + "</tbody></table></div>" +
    '<div class="csub" style="margin:6px 0 0">' + [kA, kB].map(k => esc(repNazovCyklu(k.c)) + ": " + (k.snimka ? "zo snímky uzavretia" : k.c.stav === "koncept" ? "z posledného uloženia konceptu" : "zo súborov (report bez snímky)")).join(" · ") + "</div></section>";
}
function repPorovnanieMilnikyHtml(Z, kA, kB){
  if (!Z) return '<section class="card rep-obd-k"><h3>Míľniky</h3><div class="csub" style="margin:0">' + (!kA.plan || !kB.plan ? "Jednému z období chýba plán." : "Posuny sa nedajú vypočítať.") + "</div></section>";
  const s = Z.sumar, pos = Z.posuny.slice().sort((a, b) => Math.abs(b.dni) - Math.abs(a.dni)), MAX = 12;
  const kusy = [s.posunute ? s.posunute + " neskôr" : "", s.uvolnene ? s.uvolnene + " skôr" : "", s.novoOneskorene ? s.novoOneskorene + " novo po termíne" : "", s.dokoncene ? s.dokoncene + " " + repSk(s.dokoncene, "dokončený", "dokončené", "dokončených") : "",
    Z.rozsah.noveMilniky ? Z.rozsah.noveMilniky + " " + repSk(Z.rozsah.noveMilniky, "nový", "nové", "nových") : "", Z.rozsah.odobrateMilniky ? Z.rozsah.odobrateMilniky + " " + repSk(Z.rozsah.odobrateMilniky, "odobratý", "odobraté", "odobratých") : ""].filter(Boolean);
  return '<section class="card rep-obd-k" aria-labelledby="repPorMil"><h3 id="repPorMil">Posunuté míľniky</h3><div class="csub" style="margin:0 0 6px">' + (kusy.length ? esc(kusy.join(" · ")) : "Žiadny míľnik sa neposunul o " + Z.prahy.posunDni + " a viac dní.") + "</div>" +
    (pos.length ? '<div style="overflow-x:auto"><table class="rep-tab-obd rep-por-tab"><thead><tr><th scope="col">Míľnik</th><th scope="col" class="c">' + esc(repDMR(kA.c.stav_ku_dnu)) + '</th><th scope="col" class="c">' + esc(repDMR(kB.c.stav_ku_dnu)) + '</th><th scope="col" class="c">Posun</th></tr></thead><tbody>' +
      pos.slice(0, MAX).map(x => "<tr><th scope=\"row\">" + esc(x.nazov) + (x.oblast ? '<div class="csub" style="margin:0">' + esc(x.oblast) + "</div>" : "") + '</th><td class="c">' + esc(repDMR(x.predtym)) + '</td><td class="c">' + esc(repDMR(x.teraz)) +
        '</td><td class="c ' + (x.dni > 0 ? "rep-horsie" : "rep-lepsie") + '">' + (x.dni > 0 ? "+" : "−") + Math.abs(x.dni) + " " + repSk(Math.abs(x.dni), "deň", "dni", "dní") + "</td></tr>").join("") + "</tbody></table></div>" +
      (pos.length > MAX ? '<div class="csub" style="margin:6px 0 0">… a ďalších ' + (pos.length - MAX) + " — celý zoznam je na strane Zmeny v reporte novšieho obdobia (pri susedných obdobiach).</div>" : "") : "") + "</section>";
}
function repPorovnanieRegistreHtml(R, kA, kB){
  const rovnake = ["issue", "ct", "dep"].filter(d => kA.V[d] && kA.V[d] === kB.V[d]);
  const pozn = rovnake.length ? '<div class="csub" style="margin:6px 0 0">' + esc(rovnake.map(d => REP_DRUH_KRATKO[d]).join(", ")) + (rovnake.length === 1 ? " je" : " sú") + " v oboch obdobiach ten istý súbor — nič sa neporovnáva.</div>" : "";
  if (!R) return '<section class="card rep-obd-k"><h3>Registre</h3><div class="csub" style="margin:0">' + (rovnake.length ? "" : "Obdobia nemajú spoločný register (Issue Log, Commitment Tracker, Dependency Log).") + "</div>" + pozn + "</section>";
  const q = R.sumar, P = REP.porovnanie, z = R.zmeny;
  const pocet = (n, t) => '<div class="rep-por-pocet"><b>' + n + "</b><span>" + esc(t) + "</span></div>";
  return '<section class="card rep-obd-k" aria-labelledby="repPorReg"><h3 id="repPorReg">Registre</h3><div class="rep-por-pocty">' +
    (R.porovnane.issue ? pocet(q.noveIssue, repSk(q.noveIssue, "nový problém", "nové problémy", "nových problémov")) + pocet(q.uzavrete, repSk(q.uzavrete, "uzavretý problém", "uzavreté problémy", "uzavretých problémov")) + pocet(q.priorita + q.terminIssue + q.znovu, "iná priorita, termín alebo znova otvorené") : "") +
    (R.porovnane.ct ? pocet(q.zavazky, repSk(q.zavazky, "zmena v záväzkoch", "zmeny v záväzkoch", "zmien v záväzkoch")) : "") + (R.porovnane.dep ? pocet(q.zavislosti, repSk(q.zavislosti, "zmena v závislostiach", "zmeny v závislostiach", "zmien v závislostiach")) : "") + "</div>" +
    (z.length ? '<button class="aabtn" style="margin-top:8px" aria-expanded="' + !!P.zoznam + '" onclick="REP.porovnanie.zoznam=!REP.porovnanie.zoznam;repPrekresli()">' + (P.zoznam ? "Skryť zoznam zmien" : "Zobraziť zoznam zmien (" + z.length + ")") + "</button>" : "") +
    (P.zoznam && z.length ? '<div style="overflow-x:auto;margin-top:8px"><table class="rep-tab-obd rep-por-tab"><thead><tr><th scope="col">Register</th><th scope="col">ID</th><th scope="col">Zmena</th><th scope="col">Predtým → teraz</th></tr></thead><tbody>' +
      z.slice(0, 200).map(x => "<tr><td>" + esc(REP_DRUH_KRATKO[x.reg] || x.reg) + "</td><td>" + esc(x.id || "") + "</td><td><b>" + esc(x.zmena) + "</b>" + (x.popis ? '<div class="csub" style="margin:0">' + esc(x.popis) + "</div>" : "") + "</td><td>" + esc((x.predtym || "—") + " → " + (x.teraz || "—")) + "</td></tr>").join("") +
      "</tbody></table></div>" + (z.length > 200 ? '<div class="csub">Zobrazených prvých 200 zmien.</div>' : "") : "") + pozn + "</section>";
}
async function repVyberVstup(druh, id){
  const O = REP.cyklusObsah; O.vstupy = O.vstupy || {};
  if (id) { O.vstupy[druh] = id; try { await repNacitajVstup(id); } catch (e) { return repChyba(e, "Vstup sa nepodarilo načítať"); } }
  else delete O.vstupy[druh];
  repPrekresli();
}

function repKrokKontrola(K){
  if (K.lenStat) return repStatKontrolaHtml(K);                      // report len zo štatistík: plán ani registre nemá
  const riadok = (u, t) => '<div style="padding:4px 0;border-top:1px solid var(--line)"><span style="color:' + (u === "chyba" ? "var(--neg)" : u === "upozornenie" ? "var(--warn,#b7791f)" : "var(--muted)") + '">' + (u === "chyba" ? "✗" : u === "upozornenie" ? "!" : "i") + '</span> ' + esc(t) + '</div>';
  let h = '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Plán — ' + K.kontroly.length + ' upozornení</b><div class="csub" style="margin:2px 0 4px">Nástroj chyby v pláne zviditeľní, neopravuje ich. Opravuje ich PMO v zdrojovom pláne.</div>' +
    (K.kontroly.map(k => riadok(k.uroven, k.text)).join("") || '<div class="csub">Bez nálezov.</div>') + '</div>';
  if (K.il) h += '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Issue Log</b><div class="csub" style="margin:2px 0">' +
    K.il.aktivne + " aktívnych · " + K.il.kriticke + " kritických · " + K.il.eskalovane + " eskalovaných podľa úrovne (stav Escalated: " + K.il.eskalovaneStav + ") · " + K.il.poTermine + " po termíne · " + K.il.bezTerminu + " bez dátumu" + (K.il.neznamyStav ? " · " + K.il.neznamyStav + " s prázdnym stavom (rátané ako aktívne)" : "") +
    (K.qa && K.qa.pohyb ? '<div class="csub" style="margin:2px 0 0">Denník (Ďalšie kroky): ' + K.qa.pohyb.zaznamov + " záznamov s dátumom v " + K.qa.pohyb.sDennikom + " problémoch" +
      (K.qa.pohyb.bezDatumu ? " · " + K.qa.pohyb.bezDatumu + " problémov má text bez dátumovej predpony (napr. „28.5.: …“) — do pohybu sa nerátajú" : "") + "</div>" : "") + '</div></div>';
  if (K.ct) h += '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Záväzky vs. plán</b><div class="csub" style="margin:2px 0">' +
    Object.entries(K.ct.pocty).filter(([, n]) => n).map(([k, n]) => n + "× " + esc(REP_CT_POPIS[k])).join(" · ") + (K.ct.planBezZavazku.length ? " · v pláne bez záväzku: " + esc(K.ct.planBezZavazku.slice(0, 10).join(", ")) : "") + '</div></div>';
  if (K.dep) h += '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Závislosti</b><div class="csub" style="margin:2px 0">' +
    K.dep.kpi.aktivne + " aktívnych · " + K.dep.kpi.blokujuce + " blokuje míľnik · " + K.dep.kpi.poTermine + " po termíne · " + K.dep.kpi.bezPrislubu + " bez prísľubu" +
    (K.dep.osireleZIssue.length ? " · Issue Log odkazuje na neexistujúce: " + esc([...new Set(K.dep.osireleZIssue.map(o => o.dep))].join(", ")) : "") + '</div></div>';
  return (K.an ? repAnKontrolaHtml(K) : "") + h + repStatKontrolaHtml(K) + repKontrolaR4Html(K);
}

function repKrokUsudok(K){
  if (K.lenStat) return repStatLenUsudokHtml(K);
  const O = REP.cyklusObsah, us = O.usudok || {}, pz = us.poznamky || {};
  const auto = K.an ? repAnNaratiV(K.an, K.model) : repNaratiV(K.model, REP.profil);
  const nar = us.naratiV && us.naratiV.text ? us.naratiV.text : "";
  const drahy = K.model.drahy.filter(d => !d.chyba).map(d => {
    const a = repAutoPoznamka(d, REP.profil.fazy).text;
    return '<tr><td><b>' + esc(d.kratky) + '</b></td><td style="width:70%"><input value="' + esc(pz[d.kluc] || "") + '" placeholder="' + esc(a ? "auto: " + a : "") + '" style="width:100%" onchange="repPoznamka(\'' + esc(d.kluc) + '\', this.value)"></td></tr>';
  }).join("");
  const pren = us.prenesene ? '<div class="card" style="padding:10px 14px;margin-bottom:10px;border-color:var(--acc)"><b>Prenesené z reportu k ' + esc(repDMR(us.prenesene.z)) + ' — overte</b>' +
    '<div class="csub" style="margin:2px 0 6px">Kľúčové otázky (★), hodnotenie RAG, poznámky k oblastiam, finančný report a výber strán sú z minulého reportu — sumy financií prepíšte na aktuálne. Čísla z plánu a súhrny sa počítajú nanovo.</div>' +
    '<button class="aabtn" onclick="repPreneseneOverene()">Overené</button></div>' : "";
  const zdroj = us.naratiV && REP_ZDROJ_TXT[us.naratiV.zdroj] && us.naratiV.zdroj !== "rucne" ? ' <span class="csub" style="margin:0">· ' + esc(REP_ZDROJ_TXT[us.naratiV.zdroj]) + "</span>" : "";
  return pren + repAiNavrhHtml(K) + '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Exekutívny súhrn</b>' + zdroj + '<div class="csub" style="margin:2px 0 6px">Prázdne pole = automatický text z dát. Napísaný text má prednosť a vo výstupe je označený ako ručný.</div>' +
    '<textarea rows="5" style="' + REP_TEXTAREA + '" placeholder="' + esc(auto) + '" onchange="repNastavNaratiV(this.value)">' + esc(nar) + '</textarea></div>' +
    (K.an ? repAnCerpanieHtml(K) : '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Poznámka k oblasti</b><div class="csub" style="margin:2px 0 6px">Jedna veta o skutočnom stave (čo je hotové, čo beží, čo blokuje). Prázdne = automatická poznámka z míľnikov.</div><table style="width:100%">' + drahy + '</table></div>') +
    repFinancieHtml() + repStatUsudokHtml(K) + repKrokUsudokQa(K);
}
function repPoznamka(kluc, text){ const u = REP.cyklusObsah.usudok = REP.cyklusObsah.usudok || {}; u.poznamky = u.poznamky || {}; if (text.trim()) u.poznamky[kluc] = text.trim(); else delete u.poznamky[kluc]; }
function repNastavNaratiV(text){ const u = REP.cyklusObsah.usudok = REP.cyklusObsah.usudok || {}; u.naratiV = text.trim() ? { text: text.trim(), zdroj: repZdrojPoUprave(u.naratiV && u.naratiV.zdroj) } : null; }

function repKrokNahlad(K){
  const O = REP.cyklusObsah, vy = O.vyber = O.vyber || {}, kon = REP.cyklus.stav === "koncept" && !REP.verziaSnimka;
  const L = repLayout(K.view, K.tema, null, { lenZahrnute: false });
  const manif = K.view.manifest;
  const vyberHtml = kon ? '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Čo pôjde do výstupu</b><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">' +
    manif.map(m => '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox"' + (m.zahrnuta ? " checked" : "") + ' onchange="repVyberSnimky(\'' + esc(m.kluc) + '\', this.checked)"> ' + esc(m.nazov) + '</label>').join("") + '</div>' +
    (K.stat && !K.lenStat ? '<label style="display:flex;gap:4px;align-items:center;margin-top:8px"><input type="checkbox"' + (K.view.snimky.some(x => x.balik === "statistiky" && x.vHlavnom) ? " checked" : "") + ' onchange="repStatVHlavnom(this.checked)"> Štatistiky aj v hlavnom reporte <span class="csub" style="margin:0">(vlastný súbor Štatistiky vznikne vždy)</span></label>' : "") +
    (K.lenStat ? "" : '<div class="csub" style="margin:8px 0 4px">Oblasti v Gantte a v detailoch oneskorení (KPI sa skrytím nemenia):</div><div style="display:flex;gap:10px;flex-wrap:wrap">' +
    K.model.drahy.filter(d => !d.chyba).map(d => '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox"' + ((vy.skryteOblasti || []).includes(d.kluc) ? "" : " checked") + ' onchange="repSkryOblast(\'' + esc(d.kluc) + '\', !this.checked)"> ' + esc(d.kratky) + '</label>').join("") + '</div>') +
    '<div style="display:flex;gap:12px;flex-wrap:wrap">' + (K.lenStat ? "" : '<div class="mfield" style="max-width:320px;margin-top:8px"><label>Detail oblastí</label><select onchange="REP.cyklusObsah.vyber.detailTvar=this.value;repPrekresli()">' +
    [["tabulka", "tabuľka s balíkmi"], ["karty", "karty oblastí"]].map(([k, t]) => '<option value="' + k + '"' + ((vy.detailTvar || "tabulka") === k ? " selected" : "") + ">" + t + "</option>").join("") + '</select></div>') +
    '<div class="mfield" style="max-width:320px;margin-top:8px"><label>Téma</label><select onchange="REP.cyklusObsah.tema=this.value;repPrekresli()">' + Object.keys(REP_TEMY).map(k => '<option value="' + k + '"' + (K.tema === k ? " selected" : "") + ">" + esc(REP_TEMY[k].nazov) + "</option>").join("") + '</select></div></div></div>' : "";
  const zahrnute = L.strany.filter(st => (manif.find(m => m.kluc === st.kluc) || {}).zahrnuta).length;
  const kpiEd = kon && REP.profil && !K.lenStat ? repKpiEditorHtml(K) : "";
  const videne = new Set();
  const strany = L.strany.map(st => {
    const zahr = (manif.find(m => m.kluc === st.kluc) || {}).zahrnuta;
    const prva = !videne.has(st.kluc); videne.add(st.kluc);
    return '<div style="margin:0 0 12px;opacity:' + (zahr ? 1 : 0.35) + '"><div class="csub" style="margin:0 0 4px;display:flex;justify-content:space-between;gap:8px">' + esc(st.nadpis || st.kluc) + (zahr ? "" : " — nejde do výstupu") +
      (kon && prva ? '<label style="display:flex;gap:4px;align-items:center;margin:0"><input type="checkbox"' + (zahr ? " checked" : "") + ' onchange="repVyberSnimky(\'' + esc(st.kluc) + '\', this.checked)"> do výstupu</label>' : "") + '</div>' +
      '<div style="border:1px solid var(--line);border-radius:6px;overflow:hidden">' + repSvgStrana(L, st).replace("<svg ", '<svg style="display:block;width:100%;height:auto" ') + '</div></div>';
  }).join("");
  return vyberHtml + kpiEd + '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:0 2px 8px;flex-wrap:wrap"><span class="csub" style="margin:0">Výstup: <b>' + zahrnute + '</b> strán. Náhľad je ten istý obraz, z ktorého sa skladá PowerPoint. ' + esc(repManifestText(K)) + '</span>' +
    '<button class="aabtn" onclick="repOverlayOtvor()">⛶ Cez celú obrazovku</button></div>' + strany;
}
// Bežná snímka je predvolene zapnutá (ukladá sa len vypnutie), voliteľná (diagnostika R12) naopak.
function repVyberSnimky(kluc, zap){
  const v = REP.cyklusObsah.vyber = REP.cyklusObsah.vyber || {};
  v.snimky = v.snimky || {};
  if (repSnimkaVolitelna(kluc)) { if (zap) v.snimky[kluc] = true; else delete v.snimky[kluc]; }
  else if (zap) delete v.snimky[kluc]; else v.snimky[kluc] = false;
  repPrekresli();
}
function repSkryOblast(kluc, skryt){ const v = REP.cyklusObsah.vyber = REP.cyklusObsah.vyber || {}; const s = new Set(v.skryteOblasti || []); if (skryt) s.add(kluc); else s.delete(kluc); v.skryteOblasti = [...s]; repPrekresli(); }

// Výstupy (§9.5): všetky z toho istého view-modelu; PPTX, PDF a HTML z toho
// istého layoutu ako náhľad. Problém rozloženia blokuje obrazové výstupy, nie XLSX.
function repKrokExport(K){
  if (K.lenStat) return repStatLenExportHtml(K);
  const kon = REP.cyklus.stav === "koncept" && !REP.verziaSnimka;
  const Lr = repLayout(K.view, K.tema, null, { balik: "roadmapa" }), Lq = repLayout(K.view, K.tema, null, { balik: "qa" });
  const Ls = repStatStrany(K), st = Ls.strany.length > 0;
  const chyby = Lr.problemy.concat(Lq.problemy).concat(Ls.problemy), zam = chyby.length ? " disabled" : "";
  const E = REP.emlPrilohy = REP.emlPrilohy || { roadmapa: true, qa: true, pdf: false, xlsx: false };
  const btn = (druh, text, pri, dis) => '<button class="aabtn' + (pri ? " pri" : "") + '"' + (dis ? " disabled" : "") + ' onclick="repStiahni(\'' + druh + '\')">' + text + '</button>';
  const chk = (druh, text) => '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox"' + (E[druh] ? " checked" : "") + ' onchange="REP.emlPrilohy.' + druh + '=this.checked"> ' + text + '</label>';
  const qa = Lq.strany.length > 0;
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Kontrola pred exportom</b><div class="csub" style="margin:2px 0">' +
    (chyby.length ? '<span style="color:var(--neg)">' + chyby.length + " problémov rozloženia — PowerPoint, PDF a HTML sú zablokované.</span> " + esc(chyby.slice(0, 3).join("; "))
      : "Roadmapa " + Lr.strany.length + " strán" + (qa ? ", QA report " + Lq.strany.length + " strán" : "") + (st ? ", štatistiky " + Ls.strany.length + " strán" : "") + " — bez problémov rozloženia.") + '</div></div>' +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Výstupy</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' +
    btn("roadmapa", repAnJe(REP.profil) ? "⬇ " + esc(repSablonaNazov(REP.profil) || "Report") + " (PPTX)" : "⬇ Roadmapa (PPTX)", true, chyby.length || !Lr.strany.length) + btn("qa", "⬇ QA report (PPTX)", false, chyby.length || !qa) +
    (st ? btn("statistiky", "⬇ Štatistiky (PPTX)", false, chyby.length) + btn("stat_pdf", "⬇ Štatistiky (PDF)", false, chyby.length) : "") +
    btn("pdf", "⬇ PDF (celý report)", false, chyby.length) + btn("html", "⬇ HTML report", false, chyby.length) + btn("xlsx", "⬇ Dáta (XLSX)", false, false) + '</div>' +
    '<div class="csub" style="margin:6px 0 0">' + (qa ? "" : "QA report vznikne, keď report má Issue Log, záväzky alebo závislosti, alebo register zistení nie je prázdny. ") +
    "XLSX nesie oblasti, míľniky, registre s výsledkom vyhodnotenia a hárok „Na opravu pre PMO“. HTML report obsahuje len strany reportu, nie vstupy.</div>" +
    '<div class="csub" style="margin:6px 0 0">' + (kon ? "Koncept nesie na každej strane vodoznak „PRACOVNÁ VERZIA“. Po uzavretí reportu sa výstupy skladajú z nemennej snímky." : "Výstupy sa skladajú z uzavretej snímky reportu.") + '</div></div>' +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>E-mail pre Outlook</b><div class="csub" style="margin:2px 0 6px">Koncept .eml so súhrnom reportu v tele (stav, čo vyžaduje pozornosť, najbližšie míľniky' + (qa ? ", dohľad kvality" : "") + ') a s prílohami. Adresáta doplníte v Outlooku.</div>' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:6px">' + chk("roadmapa", "Roadmapa (PPTX)") + (qa ? chk("qa", "QA report (PPTX)") : "") + (st ? chk("statistiky", "Štatistiky (PPTX)") : "") + chk("pdf", "PDF") + chk("xlsx", "XLSX") + '</div>' +
    '<button class="aabtn"' + zam + ' onclick="repStiahniEml()">✉ Stiahnuť e-mail (.eml)</button></div>' + repVystupyProjektuHtml(K) + (kon ? "" : repVstupyPouziteHtml()) +
    (kon && repMozemPisat() ? '<div class="card" style="padding:10px 14px"><b>Uzavrieť report</b><div class="csub" style="margin:2px 0 6px">Uzavretím sa súbory, úsudok, register zistení a výber zamknú do snímky. Zmena potom znamená znova otvoriť a novú verziu.</div><button class="aabtn"' + zam + ' onclick="repUzavri()">Uzavrieť report</button></div>' : "");
}

function ensurePptx(){
  return nacitajKniznicu("https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js", () => window.PptxGenJS, "Knižnica pre PowerPoint");
}
// Jeden výstup ako súbor {blob, nazov} — to isté pre stiahnutie aj prílohu e-mailu.
async function repSubor(druh, K){
  const kon = REP.cyklus.stav === "koncept" && !REP.verziaSnimka;
  const meno = (REP.program.kod || "report") + "_" + { roadmapa: K.lenStat ? "Statistiky" : repAnJe(REP.profil) ? "Report" : "Roadmapa", qa: "QA", statistiky: "Statistiky", stat_pdf: "Statistiky", pdf: K.lenStat ? "Statistiky" : "Report", xlsx: "Data", html: K.lenStat ? "Statistiky" : "Report" }[druh] + "_" + REP.cyklus.stav_ku_dnu + (kon ? "_koncept" : "");
  const lay = balik => {
    const L = repLayout(K.view, K.tema, null, balik ? { balik } : {});
    if (L.problemy.length) throw new Error("rozloženie má problémy: " + L.problemy[0]);
    return kon ? repVodoznak(L) : L;
  };
  if (druh === "roadmapa" || druh === "qa" || druh === "statistiky") {
    const P = await ensurePptx(), L = lay(druh);
    if (!L.strany.length) throw new Error("vo výbere nie je žiadna strana");
    return { blob: await repPptx(P, L, { nazov: K.view.nazov }).write({ outputType: "blob" }), nazov: meno + ".pptx" };
  }
  if (druh === "pdf" || druh === "stat_pdf") {
    const J = await ensureJsPDF(), FP = await fakturaPdfModul(), L = lay(druh === "stat_pdf" ? "statistiky" : null);
    if (!L.strany.length) throw new Error("vo výbere nie je žiadna strana");
    return { blob: repPdf(J.jsPDF, L, FP).output("blob"), nazov: meno + ".pdf" };
  }
  if (druh === "html") return { blob: new Blob([repHtmlReport(K.lenStat ? [{ nazov: "Štatistiky", layout: lay("roadmapa") }] : [{ nazov: "Roadmapa", layout: lay("roadmapa") }, { nazov: "QA report", layout: lay("qa") }].concat(K.view.snimky.some(x => x.balik === "statistiky" && !x.vHlavnom) ? [{ nazov: "Štatistiky", layout: lay("statistiky") }] : []),
    { nazov: K.view.nazov, stavKuDnu: K.view.stavKuDnu, koncept: kon })], { type: REP_MIME.html }), nazov: meno + ".html" };
  if (druh === "xlsx") {
    const X = await ensureXlsxStyle(), F = await ensureFflate();
    const wb = K.lenStat ? repStatLenXlsx(X, K) : repXlsxBalik(X, K);
    return { blob: new Blob([repXlsxDopln(F, new Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" })), wb.repOverenia)], { type: REP_MIME.xlsx }), nazov: meno + ".xlsx" };
  }
  throw new Error("neznámy výstup " + druh);
}
async function repStiahni(druh){
  try {
    REP.pracuje = "Skladám výstup…"; repPrekresli();
    const s = await repSubor(druh, repKontextCyklu());
    downloadBlob(s.blob, s.nazov);
    await repLogExport({ roadmapa: "roadmapa_pptx", qa: "qa_pptx", statistiky: "stat_pptx" }[druh] || druh, s.blob);
    REP.pracuje = "";
  } catch (e) { return repChyba(e, "Výstup sa nepodarilo zostaviť"); }
  repPrekresli();
}
async function repStiahniEml(){
  try {
    REP.pracuje = "Skladám e-mail…"; repPrekresli();
    const K = repKontextCyklu(), E = REP.emlPrilohy || {}, qa = repLayout(K.view, K.tema, null, { balik: "qa" }).strany.length > 0;
    const prilohy = [];
    const st = repStatStrany(K).strany.length > 0;
    for (const d of ["roadmapa", "qa", "statistiky", "pdf", "xlsx"]) if (E[d] && (d !== "qa" || qa) && (d !== "statistiky" || (st && !K.lenStat))) prilohy.push(await repSubor(d, K));
    const sp = repEmlSprava(K);
    const eml = await vykazEml("", sp.predmet, sp.text, prilohy, '<!doctype html><html><head><meta charset="utf-8"></head><body>' + sp.html + "</body></html>");
    downloadBlob(eml, (REP.program.kod || "report") + "_Email_" + REP.cyklus.stav_ku_dnu + ".eml");
    await repLogExport("eml", eml);
    REP.pracuje = "";
  } catch (e) { return repChyba(e, "E-mail sa nepodarilo zostaviť"); }
  repPrekresli();
}

async function repUlozCyklus(){
  try {
    REP.pracuje = "Ukladám report…"; repPrekresli();
    const d = await b2bEdge("rep_cyklus_uloz", { cyklus: REP.cyklus.id, verzia: REP.cyklus.verzia, obsah: REP.cyklusObsah });
    REP.cyklus.verzia = d.verzia; REP.pracuje = "";
    const z = REP.cykly.find(x => x.id === REP.cyklus.id);
    if (z) { z.verzia = d.verzia; z.upravene = new Date().toISOString(); }
    REP.obsahCyklov[REP.cyklus.id] = { verzia: d.verzia, obsah: JSON.parse(JSON.stringify(REP.cyklusObsah)) };
  } catch (e) {
    if (e.stav === 409) { REP.pracuje = ""; alert("Report medzitým zmenil niekto iný. Načítam aktuálny stav — vaše posledné úpravy treba zopakovať."); return repOtvorCyklus(REP.cyklus.id); }
    return repChyba(e, "Report sa nepodarilo uložiť");
  }
  repPrekresli();
}
async function repUzavri(){
  if (REP.registre.zistenia && REP.registre.zistenia.zmenene) return alert("Register zistení má neuložené zmeny — uložte ho, potom report uzavrite.");
  if (!confirm("Uzavrieť report k " + repDMR(REP.cyklus.stav_ku_dnu) + "? Súbory, úsudok, register zistení a výber sa zamknú do snímky.")) return;
  try {
    // výsledné farby RAG idú do obsahu cyklu — z nich nový cyklus skladá vývoj RAG
    const K0 = repKontextCyklu(), bod = K0 && K0.qa ? repRagBod(REP.cyklus.stav_ku_dnu, K0.qa.rag) : null;
    if (bod) REP.cyklusObsah.ragVysledok = bod; else delete REP.cyklusObsah.ragVysledok;
    await repUlozCyklus();
    const K = repKontextCyklu();
    // QA kontext bez modelu a registrov — tie sú v snímke raz
    const qa = K.qa ? Object.assign({}, K.qa, { model: undefined, ct: undefined, dep: undefined, il: undefined }) : null;
    const snimka = { schema: 3, lenStat: !!K.lenStat, model: K.model, view: K.view, kontroly: K.kontroly, ct: K.ct, dep: K.dep, il: K.il, qa, tema: K.tema,
      zmeny: K.zmeny, trend: K.trend, zmenyRegistrov: K.zmenyRegistrov, baseline: K.baseline, stat: K.stat || null,
      protokoly: K.protokoly, registreVerzie: K.registreVerzie,
      profilVerzia: REP.profilVerzia, vstupy: Object.assign({}, REP.cyklusObsah.vstupy), obsah: REP.cyklusObsah };
    REP.pracuje = "Uzatváram…"; repPrekresli();
    await b2bEdge("rep_cyklus_uzavri", { cyklus: REP.cyklus.id, verzia: REP.cyklus.verzia, obsah: snimka });
    REP.krok = "prehlad";
    await repOtvorProgram(REP.program.id); await repOtvorCyklus(REP.cyklus.id);
  } catch (e) { repChyba(e, "Report sa nepodarilo uzavrieť"); }
}
async function repOtvorZnova(){
  if (!confirm("Znova otvoriť report? Vznikne nová verzia konceptu; uzavretá snímka ostáva v histórii.")) return;
  try { await b2bEdge("rep_cyklus_otvor", { cyklus: REP.cyklus.id, verzia: REP.cyklus.verzia }); await repOtvorProgram(REP.program.id); await repOtvorCyklus(REP.cyklus.id); }
  catch (e) { repChyba(e, "Report sa nepodarilo otvoriť"); }
}

// Mobil (D11): len čítanie — posledný uzavretý cyklus.
function repMobilPrehladHtml(){
  const K = REP.pohlad === "cyklus" ? (function(){ try { return repKontextCyklu(); } catch (e) { return null; } })() : null;
  if (!K) return '<div class="aempty">Report sa tvorí a upravuje na počítači. Na mobile uvidíte prehľad uzavretého reportu — otvorte report zo zoznamu.</div>' +
    (REP.pohlad === "program" ? REP.cykly.map(c => '<div class="card" style="padding:8px 12px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center"><span>' + esc(c.nazov || repDMR(c.stav_ku_dnu)) + '</span><button class="aabtn" onclick="repOtvorCyklus(\'' + esc(c.id) + '\')">Prehľad</button></div>').join("") : "");
  if (K.lenStat) return repStatLenMobilHtml(K);
  const ex = K.view.snimky.find(x => x.typ === "exec");
  const kpi = ex ? ex.kpi : [], poz = ex ? ex.pozornost : [];
  return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">' + kpi.map(k => '<div class="card" style="padding:8px 10px"><div class="csub" style="margin:0">' + esc(k.popis) + '</div><b style="font-size:20px">' + esc(k.hodnota) + '</b></div>').join("") + '</div>' +
    '<div class="card" style="padding:10px 12px"><b>Vyžaduje pozornosť</b>' + (poz.map(p => '<div style="padding:4px 0;border-top:1px solid var(--line)"><b>' + esc(p.kratky) + '</b> <span class="csub" style="margin:0">' + esc(p.dovod) + '</span></div>').join("") || '<div class="csub">Nič.</div>') + '</div>' +
    (K.qa ? '<div class="card" style="padding:10px 12px;margin-top:10px"><b>Dohľad kvality</b>' + K.qa.rag.map(d => '<div style="padding:4px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:8px"><span>' +
      esc(d.nazov) + (d.komentar ? '<span class="csub" style="display:block;margin:0">' + esc(d.komentar) + "</span>" : "") + "</span>" + (repRagCip(d.farba) || '<span class="csub" style="margin:0">—</span>') + "</div>").join("") + "</div>" : "");
}

// ═══ 18. QA report (kolo R2, NAVRH §6.8, §9.3) ═══════════════════
// Dimenzie RAG: návrh z dát tam, kde dáta hovoria (s dôvodom), inak len úsudok.
// Žiadna dimenzia nemá farbu natvrdo (generátor 4.0 mal Akceptáciu vždy oranžovú
// a Governance vždy červenú, G:2341).
const REP_QA_DIMENZIE = [
  { kluc: "rozsah", nazov: "Rozsah (súlad záväzkov s plánom)" },
  { kluc: "harmonogram", nazov: "Harmonogram" },
  { kluc: "rizika", nazov: "Riziká a závislosti" },
  { kluc: "akceptacia", nazov: "Akceptácia a dokumentácia" },
  { kluc: "governance", nazov: "Riadenie a zodpovednosti" } ];
const REP_RAG = { zelena: "Zelená", oranzova: "Oranžová", cervena: "Červená" };
const REP_RAG_PRAHY = { rozsahCervena: 20, rozsahOranzova: 8, harmCervenaPodiel: 0.3, harmOranzovaPodiel: 0.1, harmCervenaPct: 70, harmOranzovaPct: 85,
  rizikaCervena: 30, rizikaOranzova: 10, blokujuceOranzova: 3 };

function repRagNavrh(kluc, Q, prahy){
  const P = Object.assign({}, REP_RAG_PRAHY, prahy || {});
  if (kluc === "rozsah" && Q.ct) {
    const n = Q.ct.vNesulade;
    return { farba: n >= P.rozsahCervena ? "cervena" : n >= P.rozsahOranzova ? "oranzova" : "zelena",
      dovod: n + " záväzkov v nesúlade s plánom (spárovaných " + Q.ct.sparovane + " z " + Q.ct.zavazky.length + ")" };
  }
  if (kluc === "harmonogram" && Q.model) {
    const p = Q.model.pocty, podiel = p.drahy ? p.oneskorene / p.drahy : 0, pct = Q.model.program.pct;
    const farba = (podiel >= P.harmCervenaPodiel || pct < P.harmCervenaPct) ? "cervena" : (podiel >= P.harmOranzovaPodiel || pct < P.harmOranzovaPct) ? "oranzova" : "zelena";
    return { farba, dovod: p.oneskorene + " z " + p.drahy + " oblastí má oneskorený míľnik, postup programu " + pct + " %" };
  }
  if (kluc === "rizika" && (Q.il || Q.dep)) {
    const k = Q.il ? Q.il.kriticke : 0, b = Q.dep ? Q.dep.kpi.blokujuce : 0;
    let farba = k >= P.rizikaCervena ? "cervena" : k >= P.rizikaOranzova ? "oranzova" : "zelena";
    if (farba === "zelena" && b >= P.blokujuceOranzova) farba = "oranzova";
    return { farba, dovod: (Q.il ? k + " kritických aktívnych problémov" : "Issue Log nie je nahraný") + (Q.dep ? ", " + b + " závislostí blokuje míľnik" : "") };
  }
  return null;
}

// Čísla naratívu = výsledné hodnoty dlaždíc (aj s prepisom QA), nie druhý výpočet.
function repQaNaratiV(Q, kv){
  const m = Q.model, t = [], h = (k, v) => (kv && kv[k] != null ? kv[k] : v);
  if (Q.il) t.push("K " + repDMR(m.stavKuDnu) + " eviduje Issue Log " + h("aktivne", Q.il.aktivne) + " aktívnych problémov, z toho " + h("kriticke", Q.il.kriticke) + " kritických a " + h("eskalovane", Q.il.eskalovane) + " eskalovaných.");
  t.push(m.pocty.oneskorene + " z " + m.pocty.drahy + " oblastí má oneskorený míľnik; postup programu je " + m.program.pct + " %.");
  if (Q.ct) t.push("Z " + Q.ct.sparovane + " spárovaných záväzkov dodávateľov je " + Q.ct.vNesulade + " v nesúlade s plánom" + (Q.ct.pocty.CHYBA_V_PLANE ? " a " + Q.ct.pocty.CHYBA_V_PLANE + " v pláne chýba" : "") + ".");
  if (Q.dep && Q.dep.kpi.aktivne) t.push(Q.dep.kpi.blokujuce + " z " + Q.dep.kpi.aktivne + " aktívnych závislostí blokuje míľnik, " + Q.dep.kpi.poTermine + " je po termíne.");
  return t.join(" ");
}

// Kontext QA: všetko, z čoho sa skladajú QA snímky, XLSX aj e-mail (jedno miesto).
function repQa(vstup){
  const { model, profil, il, ilRiadky, ct, dep, zistenia, usudok, oblastIssue, oblastPopis, pohybOd } = vstup;
  const us = usudok || {}, prepisy = us.kpiPrepisy || {}, ragUs = us.rag || {};
  const Q = { model, il, ct, dep };
  const kpiVyp = [
    { kluc: "aktivne", popis: "Otvorené problémy", hodnota: il ? il.aktivne : null, sub: "aktívne v Issue Logu", akcent: "blue" },
    { kluc: "kriticke", popis: "Kritické", hodnota: il ? il.kriticke : null, sub: "priorita Critical", akcent: "red" },
    { kluc: "vysoke", popis: "Vysoké", hodnota: il ? il.vysoke : null, sub: "priorita High", akcent: "amber" },
    { kluc: "eskalovane", popis: "Eskalované", hodnota: il ? il.eskalovane : null, sub: il ? "stav Escalated: " + il.eskalovaneStav : "", akcent: "textSec" },
    { kluc: "oneskorene", popis: "Oneskorené oblasti", hodnota: model.pocty.oneskorene, sub: "z " + model.pocty.drahy + " s oneskoreným míľnikom", akcent: model.pocty.oneskorene ? "red" : "green" } ];
  const kpi = kpiVyp.filter(k => k.hodnota != null).map(k => {
    const p = prepisy[k.kluc];
    return p && p.hodnota !== "" && p.hodnota != null
      ? Object.assign({}, k, { hodnota: String(p.hodnota), vypocitane: k.hodnota, sub: "vypočítané " + k.hodnota + (p.dovod ? " · " + p.dovod : ""), prepis: true })
      : Object.assign({}, k, { hodnota: String(k.hodnota), vypocitane: k.hodnota, prepis: false });
  });
  const rag = (profil.qaDimenzie || REP_QA_DIMENZIE).map(d => {
    const navrh = repRagNavrh(d.kluc, Q, profil.metriky && profil.metriky.rag);
    const u = ragUs[d.kluc] || {};
    const farba = u.farba || (navrh && navrh.farba) || null;
    return { kluc: d.kluc, nazov: d.nazov, navrh, farba, komentar: u.komentar || (navrh && !u.farba ? navrh.dovod : ""),
      prebite: !!(u.farba && navrh && u.farba !== navrh.farba), zdroj: u.farba ? "usudok" : navrh ? "navrh" : "ziadny" };
  });
  const hviezdy = new Set(us.kluceOtazky || []);
  const pri = { critical: 0, high: 1, medium: 2, low: 3 };
  const zoradIssue = (a, b) => (b.aktivny === a.aktivny ? 0 : a.aktivny ? -1 : 1) || ((pri[a.prioritaKluc] ?? 9) - (pri[b.prioritaKluc] ?? 9)) || String(a.id).localeCompare(String(b.id));
  const issue = (ilRiadky || []).map(z => Object.assign({}, z, oblastPopis ? { oblastProfil: oblastPopis(z) } : {}, { dennik: repDennik(z.dalsieKroky, model.stavKuDnu) })).sort(zoradIssue);
  const pohyb = ilRiadky ? repPohybIssue(issue, model.stavKuDnu, pohybOd, profil.metriky && profil.metriky.bezPohybuDni) : null;
  const kluceOtazky = issue.filter(z => hviezdy.has(z.kluc));
  const zist = ((zistenia && zistenia.riadky) || []).filter(z => z.stav !== "zrusene");
  const kv = Object.fromEntries(kpi.map(k => [k.kluc, k.hodnota]));
  return { kpi, rag, naratiV: us.qaNaratiV && us.qaNaratiV.text ? us.qaNaratiV.text : repQaNaratiV(Q, kv), naratiVZdroj: us.qaNaratiV && us.qaNaratiV.text ? "rucne" : "auto",
    kluceOtazky, issue, pohyb, zistenia: zist, ct, dep, il, model,
    postup: model.drahy.filter(d => !d.chyba).map(d => ({ kluc: d.kluc, kratky: d.kratky, skupina: ((profil.skupiny || []).find(s => s.kluc === d.skupina) || {}).nazov || "",
      pct: d.pct, fazy: profil.fazy.map(f => ({ kluc: f.kluc, r: d.fazy[f.kluc] })), oneskorena: d.oneskorena,
      problemy: ilRiadky && oblastIssue ? repProblemyOblasti(ilRiadky, oblastIssue, d.kluc) : null })) };
}

function repQaSnimky(Q, vybrane){
  const s = [];
  // snímka nesie len to, čo kreslí — model je v snímke cyklu už raz
  s.push({ kluc: "qa-dashboard", typ: "qaDashboard", nazov: "QA: dohľad kvality", zahrnuta: vybrane("qa-dashboard"), qa: { kpi: Q.kpi, rag: Q.rag, naratiV: Q.naratiV } });
  if (Q.ragTrend) s.push(repRagTrendSnimka(Q.ragTrend, vybrane));
  if (Q.kluceOtazky.length) s.push({ kluc: "qa-otazky", typ: "qaTabulka", nazov: "QA: kľúčové otvorené otázky", zahrnuta: vybrane("qa-otazky"),
    kicker: "Dohľad kvality", nadpis: "Kľúčové otvorené otázky", tabulka: repQaTabOtazky(Q.kluceOtazky) });
  if (Q.pohyb && Q.pohyb.sDennikom) s.push(repPohybSnimka(Q.pohyb, vybrane));
  if (Q.zistenia.length) s.push({ kluc: "qa-zistenia", typ: "qaTabulka", nazov: "QA: register zistení", zahrnuta: vybrane("qa-zistenia"),
    kicker: "Dohľad kvality", nadpis: "Register zistení a odporúčaní", tabulka: repQaTabZistenia(Q.zistenia) });
  if (Q.ct) s.push({ kluc: "qa-zavazky", typ: "qaTabulka", nazov: "QA: záväzky vs. plán", zahrnuta: vybrane("qa-zavazky"),
    kicker: "Dohľad kvality", nadpis: "Záväzky dodávateľov vs. plán", sumar: ["V_SULADE", "PLAN_NESKOR", "PO_TERMINE", "DATUM_NESULAD", "CHYBA_V_PLANE"].concat(Q.ct.pocty.CAKA_NA_TERMIN ? ["CAKA_NA_TERMIN"] : []).map(k => ({ popis: REP_CT_POPIS[k], hodnota: String(Q.ct.pocty[k] || 0), akcent: k === "V_SULADE" ? "green" : k === "PO_TERMINE" ? "red" : "amber" })),
    tabulka: repQaTabZavazky(Q.ct) });
  if (Q.dep && Q.dep.kpi.aktivne) s.push({ kluc: "qa-zavislosti", typ: "qaTabulka", nazov: "QA: závislosti", zahrnuta: vybrane("qa-zavislosti"),
    kicker: "Dohľad kvality", nadpis: "Závislosti, ktoré blokujú alebo meškajú",
    sumar: [{ popis: "Aktívne", hodnota: String(Q.dep.kpi.aktivne), akcent: "blue" }, { popis: "Blokuje míľnik", hodnota: String(Q.dep.kpi.blokujuce), akcent: "red" },
      { popis: "Po termíne", hodnota: String(Q.dep.kpi.poTermine), akcent: "amber" }, { popis: "Bez prísľubu", hodnota: String(Q.dep.kpi.bezPrislubu), akcent: "textSec" }],
    tabulka: repQaTabZavislosti(Q.dep) });
  s.push({ kluc: "qa-postup", typ: "qaTabulka", nazov: "QA: postup po oblastiach", zahrnuta: vybrane("qa-postup"),
    kicker: "Dohľad kvality", nadpis: "Postup programu po oblastiach", tabulka: repQaTabPostup(Q.postup) });
  return s;
}

// Tabuľky: stĺpce s podielom šírky, bunky ako text; farba bunky voliteľne.
const REP_PRIORITA_TXT = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
function repTerminTxt(d, t){ return d ? repDMR(d) : (t || "—"); }
function repQaTabOtazky(rows){
  return { stlpce: [{ n: "ID", w: 0.1 }, { n: "Oblasť", w: 0.12 }, { n: "Popis", w: 0.42 }, { n: "Priorita", w: 0.08 }, { n: "Termín", w: 0.1 }, { n: "Stav", w: 0.1 }, { n: "Eskalované na", w: 0.08 }],
    riadky: rows.map(z => ({ b: [z.id || "—", (z.oblast || []).join(", "), z.popis || "", REP_PRIORITA_TXT[z.prioritaKluc] || z.priorita || "", repTerminTxt(z.termin, z.terminText), z.stav || "—", z.eskalacia || ""],
      farby: { 3: z.prioritaKluc === "critical" ? "red" : z.prioritaKluc === "high" ? "amber" : null } })) };
}
function repQaTabZistenia(rows){
  const sul = { nesulad: "Nesúlad", ciastocny: "Čiastočný", nedefinovane: "Nedefinované", sulad: "Súlad" };
  return { stlpce: [{ n: "ID", w: 0.06 }, { n: "Oblasť", w: 0.11 }, { n: "Zistenie", w: 0.28 }, { n: "Závažnosť", w: 0.08 }, { n: "Odporúčanie", w: 0.24 }, { n: "Termín", w: 0.08 }, { n: "Stav", w: 0.07 }, { n: "Súlad", w: 0.08 }],
    riadky: rows.map(z => ({ b: [z.id, z.oblast || "", z.zistenie || "", REP_PRIORITA_TXT[z.zavaznost] || z.zavaznost || "", z.odporucanie || "", repTerminTxt(z.termin, z.terminText),
      ({ otvorene: "Otvorené", riesi: "V riešení", uzavrete: "Uzavreté" })[z.stav] || z.stav || "", sul[z.sulad] || ""],
      farby: { 3: z.zavaznost === "critical" ? "red" : z.zavaznost === "high" ? "amber" : null, 7: z.sulad === "nesulad" ? "red" : z.sulad === "ciastocny" ? "amber" : null } })) };
}
function repQaTabZavazky(ct){
  const rows = ct.zavazky.filter(z => ["PO_TERMINE", "PLAN_NESKOR", "DATUM_NESULAD", "CHYBA_V_PLANE", "CAKA_NA_TERMIN"].includes(z.hlavny))
    .sort((a, b) => REP_CT_PORADIE.indexOf(a.hlavny) - REP_CT_PORADIE.indexOf(b.hlavny) || String(a.kod).localeCompare(String(b.kod)));
  return { stlpce: [{ n: "Kód", w: 0.08 }, { n: "Dodávka", w: 0.2 }, { n: "Míľnik v pláne", w: 0.26 }, { n: "Záväzok", w: 0.09 }, { n: "Plán", w: 0.09 }, { n: "%", w: 0.05 }, { n: "Δ dní", w: 0.06 }, { n: "Stav", w: 0.17 }],
    riadky: rows.map(z => ({ b: [z.id, z.dodavka || z.oblastCt || "", z.uloha ? z.uloha.nazov : "—", z.commit ? repDMR(z.commit) : "—", z.uloha && z.uloha.finish ? repDMR(z.uloha.finish) : "—",
      z.uloha ? z.uloha.pct + " %" : "", z.deltaDni == null ? "" : (z.deltaDni > 0 ? "+" : "") + z.deltaDni, REP_CT_POPIS[z.hlavny] + (z.hlavny === "CAKA_NA_TERMIN" && z.cakaNa.length ? ": " + z.cakaNa.join(", ") : "") + (z.prepis ? " (ručne)" : "")],
      farby: { 7: z.hlavny === "PO_TERMINE" ? "red" : "amber" } })),
    prazdne: "Žiadny záväzok nie je v nesúlade s plánom." };
}
function repQaTabZavislosti(dep){
  const vaha = z => (z.priznaky.includes("BLOKUJE_MILNIK") ? 0 : 10) + (z.priznaky.includes("PO_TERMINE") ? 0 : 5) + ({ critical: 0, high: 1, medium: 2, low: 3 }[z.dopadKluc] ?? 4);
  const rows = dep.zavislosti.filter(z => z.aktivny !== false && (z.priznaky.includes("BLOKUJE_MILNIK") || z.priznaky.includes("PO_TERMINE") || z.priznaky.includes("RIZIKO_SKLZU"))).sort((a, b) => vaha(a) - vaha(b));
  const P = { BLOKUJE_MILNIK: "blokuje míľnik", PO_TERMINE: "po termíne", RIZIKO_SKLZU: "riziko sklzu", BEZ_PRISLUBU: "bez prísľubu", BEZ_VAZBY: "bez väzby", OSIRELA_VAZBA: "osirelá väzba" };
  return { stlpce: [{ n: "ID", w: 0.07 }, { n: "Názov", w: 0.25 }, { n: "Od → pre", w: 0.17 }, { n: "Potrebné do", w: 0.09 }, { n: "Prísľub", w: 0.09 }, { n: "Stav", w: 0.09 }, { n: "Príznaky", w: 0.24 }],
    riadky: rows.map(z => ({ b: [z.id, z.nazov || "", (z.poskytovatel || "?") + " → " + (z.prijemca || "?"), repTerminTxt(z.potrebne), repTerminTxt(z.prislub), z.stav || "", z.priznaky.map(p => P[p] || p).join(", ")],
      farby: { 6: z.priznaky.includes("BLOKUJE_MILNIK") ? "red" : "amber" } })),
    prazdne: "Žiadna aktívna závislosť neblokuje ani nemešká." };
}
// Problémy (krit.) = aktívne a započítané problémy Issue Logu priradené k oblasti
// číselníkom; stĺpec je len vtedy, keď cyklus Issue Log má.
function repProblemyOblasti(riadky, oblastIssue, kluc){
  const akt = riadky.filter(z => z.aktivny && !(z.anotacia && z.anotacia.nezapocitat) && oblastIssue(z).includes(kluc));
  return { spolu: akt.length, krit: akt.filter(z => z.prioritaKluc === "critical").length };
}
function repQaTabPostup(postup){
  const fz = postup.length ? postup[0].fazy.map(f => f.kluc) : [];
  const pr = postup.some(p => p.problemy), wPr = pr ? 0.1 : 0;
  const wF = fz.length ? Math.min(0.14, (0.5 - wPr) / fz.length) : 0;
  const iSt = 3 + fz.length + (pr ? 1 : 0);
  return { stlpce: [{ n: "Oblasť", w: 0.2 }, { n: "Skupina", w: 0.18 }, { n: "%", w: 0.07 }].concat(fz.map(k => ({ n: k, w: wF }))).concat(pr ? [{ n: "Problémy (krit.)", w: wPr }] : []).concat([{ n: "Stav", w: 1 - 0.45 - wPr - wF * fz.length }]),
    riadky: postup.map(p => ({ b: [p.kratky, p.skupina, p.pct + " %"].concat(p.fazy.map(f => !f.r ? "—" : f.r.hotove ? "✓ " + repDM(f.r.datum) : repDM(f.r.datum) + (f.r.oneskorene ? " !" : "")))
        .concat(pr ? [p.problemy ? p.problemy.spolu + " (" + p.problemy.krit + ")" : "—"] : []).concat([p.oneskorena ? "oneskorená" : p.pct >= 100 ? "dokončená" : "v pláne"]),
      farby: Object.assign({ 2: p.pct >= 70 ? "green" : p.pct >= 40 ? "blue" : "amber", [iSt]: p.oneskorena ? "red" : null },
        pr && p.problemy && p.problemy.krit ? { [3 + fz.length]: "red" } : {},
        Object.fromEntries(p.fazy.map((f, i) => [3 + i, f.r && f.r.oneskorene ? "red" : f.r && f.r.hotove ? "green" : null]))) })) };
}

// Kreslenie tabuľky: vráti index prvého nenakresleného riadku. Bunka najviac
// 3 riadky textu; výška riadku podľa najdlhšej bunky. Hlavička na každej strane.
function repKresliTabulku(A, T, x, y, w, tab, od, maxY, pt){
  pt = pt || 9;
  const lh = pt * 1.2 / 72, pad = 0.05;
  const sirky = tab.stlpce.map(s => s.w * w);
  const farba = k => k === "red" ? T.red : k === "amber" ? T.amber : k === "green" ? T.green : k === "blue" ? T.blue : null;
  const hH = lh + 2 * pad;
  A.rect(x, y, w, hH, { fill: T.tableHead });
  let cx = x;
  tab.stlpce.forEach((s, i) => { A.text(cx + 0.06, y, sirky[i] - 0.1, hH, repSkrat(s.n, sirky[i] - 0.1, pt, true, T.font), { pt, bold: true, color: T.tableHeadText }); cx += sirky[i]; });
  y += hH;
  let i = od;
  for (; i < tab.riadky.length; i++) {
    const r = tab.riadky[i];
    const bunky = r.b.map((t, j) => repZalom(String(t == null ? "" : t), sirky[j] - 0.1, pt, false, T.font, 3));
    const n = Math.max(1, ...bunky.map(b => b.length));
    const h = n * lh + 2 * pad;
    if (y + h > maxY) break;
    if ((i - od) % 2 === 1) A.rect(x, y, w, h, { fill: T.rowTint });
    cx = x;
    bunky.forEach((b, j) => {
      const c = farba((r.farby || {})[j]);
      if (b.length && b.some(Boolean)) A.text(cx + 0.06, y + pad, sirky[j] - 0.1, n * lh, b, { pt, valign: "t", color: c || T.text, bold: !!c || !!r.tucne });
      cx += sirky[j];
    });
    A.line(x, y + h, x + w, y + h, { color: T.border, lw: 0.5 });
    y += h;
  }
  if (!tab.riadky.length) A.text(x, y + 0.05, w, 0.3, tab.prazdne || "Bez záznamov.", { pt: 10, color: T.textSec });
  return i;
}

function repRagFarba(T, f){ return f === "zelena" ? T.green : f === "oranzova" ? T.amber : f === "cervena" ? T.red : T.border; }

REP_LAYOUTY.qaDashboard = function(s, view, T){
  const A = repPrvky(T), Q = s.qa;
  let y = repHlavicka(A, T, "QA report — dohľad kvality", view.nazov || "Dohľad kvality", "Stav " + repDMR(view.stavKuDnu));
  repDlazdice(A, T, Q.kpi.map(k => ({ popis: k.popis + (k.prepis ? " *" : ""), hodnota: k.hodnota, sub: k.sub, akcent: k.akcent })), y, 0.85, view.farby);
  y += 0.85 + 0.25;
  const wL = 4.6, xR = REP_L + wL + 0.3, wR = REP_CW - wL - 0.3;
  A.text(REP_L, y, wL, 0.24, "CELKOVÝ STAV", { pt: 10, bold: true, color: T.textSec });
  A.text(xR, y, wR, 0.24, "HODNOTENIE PO DIMENZIÁCH (RAG)", { pt: 10, bold: true, color: T.textSec });
  y += 0.3;
  const hP = 6.85 - y;
  A.rect(REP_L, y, wL, hP, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
  const riadky = repZalom(Q.naratiV, wL - 0.4, 12, false, T.font, Math.floor((hP - 0.6) / (12 * 1.25 / 72)));
  A.text(REP_L + 0.2, y + 0.18, wL - 0.4, riadky.length * 12 * 1.25 / 72 + 0.05, riadky, { pt: 12, valign: "t", lh: 1.25 });
  if (Q.kpi.some(k => k.prepis)) A.text(REP_L + 0.2, y + hP - 0.3, wL - 0.4, 0.2, "* hodnota upravená úsudkom QA (vypočítaná je pod ňou)", { pt: 8, italic: true, color: T.textTer });
  const rh = hP / Math.max(5, Q.rag.length);
  Q.rag.forEach((d, i) => {
    const yy = y + i * rh;
    A.line(xR, yy + rh, xR + wR, yy + rh, { color: T.border, lw: 0.5 });
    A.text(xR, yy + 0.08, 2.1, 0.4, repZalom(d.nazov, 2.1, 11, true, T.font, 2), { pt: 11, bold: true, valign: "t" });
    const t = d.farba ? REP_RAG[d.farba] : "—";
    A.rect(xR + 2.2, yy + 0.1, 1.05, 0.3, { fill: repRagFarba(T, d.farba), r: 0.05 });
    A.text(xR + 2.2, yy + 0.1, 1.05, 0.3, t, { pt: 10, bold: true, color: d.farba ? T.white : T.textSec, align: "c" });
    if (d.prebite) A.text(xR + 2.2, yy + 0.42, 1.05, 0.16, "úsudok QA", { pt: 7, italic: true, color: T.textTer, align: "c" });
    const kom = repZalom(d.komentar || (d.navrh ? d.navrh.dovod : "—"), wR - 3.45, 9.5, false, T.font, Math.max(1, Math.floor((rh - 0.12) / (9.5 * 1.2 / 72))));
    A.text(xR + 3.4, yy + 0.08, wR - 3.45, rh - 0.1, kom, { pt: 9.5, valign: "t", color: T.textSec });
  });
  A.text(REP_W - REP_L - 4, 6.95, 4, 0.18, "Návrh RAG z dát; farbu a komentár potvrdzuje QA.", { pt: 7.5, italic: true, color: T.textTer, align: "r" });
  return [{ prvky: A.prvky, nadpis: s.nazov }];
};

REP_LAYOUTY.qaTabulka = function(s, view, T){
  const strany = [];
  let i = 0, n = 0;
  do {
    const A = repPrvky(T);
    let y = repHlavicka(A, T, s.kicker + (n ? " — pokračovanie" : ""), s.nadpis, "Stav " + repDMR(view.stavKuDnu));
    // dlaždica s podtextom (diagnostika R12) potrebuje vyššiu, inak sa podtext zrazí s číslom
    const hD = s.sumar && s.sumar.some(k => k && k.sub) ? 0.86 : 0.7;
    if (n === 0 && s.sumar) { repDlazdice(A, T, s.sumar, y, hD, view.farby); y += hD + 0.2; }
    const dalsi = repKresliTabulku(A, T, REP_L, y, REP_CW, s.tabulka, i, 7.15, 9);
    if (dalsi === i && i < s.tabulka.riadky.length) { A.text(REP_L, y + 0.5, REP_CW, 0.3, "Riadok sa nezmestí na stranu.", { pt: 10, color: T.red }); i++; }
    else i = dalsi;
    strany.push({ prvky: A.prvky, nadpis: s.nazov + (n ? " (" + (n + 1) + ")" : "") });
    n++;
  } while (i < s.tabulka.riadky.length && n < 8);
  if (i < s.tabulka.riadky.length) strany[strany.length - 1].prvky.push({ t: "text", x: REP_L, y: 7.2, w: REP_CW, h: 0.18, s: "Nezobrazené: " + (s.tabulka.riadky.length - i) + " riadkov — celý zoznam je v XLSX.", pt: 8, italic: true, color: T.textTer, align: "l", valign: "m", font: T.font });
  return strany;
};

// ── 19. Register zistení vedený v portáli (§4.3) ──────────────────
// Dokument registra: { riadky:[…], dalsieCislo }. ID QA-nn generuje systém
// a nepoužije sa znova; zmazanie = stav „zrusene“ s dôvodom.
function repZisteniaPrazdny(){ return { schema: 1, riadky: [], dalsieCislo: 1 }; }
function repZisteniaDalsieId(doc){
  const max = doc.riadky.reduce((m, z) => { const c = String(z.id || "").match(/(\d+)\s*$/); return c ? Math.max(m, +c[1]) : m; }, 0);
  const n = Math.max(doc.dalsieCislo || 1, max + 1);
  return { id: "QA-" + String(n).padStart(2, "0"), dalsieCislo: n + 1 };
}
// Import z XLSX: pridá len zistenia s ID, ktoré register nemá. Existujúce ostanú
// tak, ako sú v portáli — import nikdy neprepíše ručnú prácu (N22).
function repZisteniaImport(doc, riadkyXlsx, kto, kedy){
  const d = JSON.parse(JSON.stringify(doc || repZisteniaPrazdny()));
  const ma = new Set(d.riadky.map(z => repNorm(z.id)));
  let pridane = 0, preskocene = 0;
  for (const r of riadkyXlsx) {
    if (!r.id || ma.has(repNorm(r.id))) { preskocene++; continue; }
    d.riadky.push({ id: r.id, oblast: r.oblast || "", zistenie: r.zistenie || "", zavaznost: r.zavaznostKluc || "", odporucanie: r.odporucanie || "",
      zodpovednost: r.zodpovednost || "", termin: r.termin || null, terminText: r.terminText || "", stav: r.stavKluc || "otvorene",
      sulad: r.suladKluc || "", suladKomentar: r.suladKomentar || "", buduce: r.buduce || "", upravil: kto || null, upravene: kedy || null, zdroj: "import" });
    ma.add(repNorm(r.id)); pridane++;
  }
  const dalsie = repZisteniaDalsieId(d); d.dalsieCislo = dalsie.dalsieCislo - 1;
  return { doc: d, pridane, preskocene };
}

// ── 20. XLSX (§9.4): dáta reportu z view-modelu a QA kontextu ─────
// Dátum ako sériové číslo Excelu (bez časového pásma, N10). Zapisovač nič
// nepočíta — číta model, view a QA kontext, z ktorých sa skladá aj PPTX.
const REP_MIME = { pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf", html: "text/html;charset=utf-8" };
function repXlsxDatum(iso){ return iso ? { t: "n", v: Math.round(repMs(iso) / REP_DEN) + 25569, z: "d.m.yyyy" } : ""; }
function repXlsxPct(p){ return p == null ? "" : { t: "n", v: p / 100, z: "0 %" }; }
const REP_XLSX_HLAVA = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "1F3864" } }, alignment: { wrapText: true, vertical: "top" } };
function repXlsxHarok(X, hlavicka, riadky, sirky){
  const ws = X.utils.aoa_to_sheet([hlavicka].concat(riadky));
  hlavicka.forEach((_, c) => { const a = X.utils.encode_cell({ r: 0, c }); if (ws[a]) ws[a].s = REP_XLSX_HLAVA; });
  for (let r = 1; r <= riadky.length; r++) for (let c = 0; c < hlavicka.length; c++) {
    const a = X.utils.encode_cell({ r, c });
    if (ws[a] && ws[a].t === "s") ws[a].s = { alignment: { wrapText: true, vertical: "top" } };
  }
  ws["!cols"] = hlavicka.map((h, i) => ({ wch: (sirky && sirky[i]) || Math.min(40, Math.max(10, String(h).length + 2)) }));
  if (riadky.length) ws["!autofilter"] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: riadky.length, c: hlavicka.length - 1 } }) };
  ws["!margins"] = { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 };
  return ws;
}
const REP_SULAD_TXT = { nesulad: "Nesúlad", ciastocny: "Čiastočný súlad", nedefinovane: "Nie je definované v metodike", sulad: "Súlad" };
const REP_STAV_ZIST_TXT = { otvorene: "Otvorené", riesi: "V riešení", uzavrete: "Uzavreté", zrusene: "Zrušené" };

// Hárok registra zistení v stĺpcoch šablóny — import ho prečíta späť bez úprav.
// Súlad ide ako „Nesúlad — komentár“; import ho rozdelí rovnako (§4.3).
function repZisteniaHarok(X, riadky, sDovodom){
  const hl = REP_REGISTRE.zistenia.stlpce.map(s => s.nazov).concat(sDovodom ? ["Dôvod zrušenia"] : []);
  return repXlsxHarok(X, hl, riadky.map(z => [z.id, z.oblast || "", z.zistenie || "", REP_PRIORITA_TXT[z.zavaznost] || "", z.odporucanie || "", z.zodpovednost || "",
    z.termin ? repXlsxDatum(z.termin) : (z.terminText || ""), REP_STAV_ZIST_TXT[z.stav] || "", (REP_SULAD_TXT[z.sulad] || "") + (z.suladKomentar ? " — " + z.suladKomentar : ""),
    z.buduce || ""].concat(sDovodom ? [z.dovodZrusenia || ""] : [])), [8, 20, 50, 10, 50, 20, 12, 12, 40, 40, 30]);
}

// „Na opravu pre PMO“ (§6.5, §17): chyby zdrojov zviditeľnené, nie opravené.
function repNaOpravu(K, protokoly){
  const op = (K.kontroly || []).map(k => ["Plán", k.kod, k.text]);
  for (const k of (K.stat && K.stat.kontroly) || []) if (k.uroven !== "info") op.push(["Štatistické dáta", k.kod, k.text]);
  for (const [d, pr] of Object.entries(protokoly || {})) {
    if (!pr || pr.stat) continue;
    const nm = REP_DRUHY[d] || d, dt = pr.datumy || {};
    if ((pr.duplicitneId || []).length) op.push([nm, "duplicitne-id", "Duplicitné ID: " + pr.duplicitneId.join(", ")]);
    if ((pr.chybajucePovinne || []).length) op.push([nm, "chyba-stlpec", "Chýbajú povinné stĺpce: " + pr.chybajucePovinne.join(", ")]);
    if (dt.bezRoka) op.push([nm, "datum-bez-roka", dt.bezRoka + " dátumov bez roka"]);
    if (dt.neplatne) op.push([nm, "datum-neplatny", dt.neplatne + " neplatných dátumov"]);
    if (dt.americke) op.push([nm, "datum-americky", dt.americke + " dátumov v americkom tvare M/D/RR (prečítané)"]);
    if (pr.prazdnyStav) op.push([nm, "prazdny-stav", pr.prazdnyStav + " záznamov bez stavu (rátané ako aktívne)"]);
    if ((pr.wbsAkoDatum || []).length) op.push([nm, "wbs-datum", "WBS prevedené Excelom na dátum: " + pr.wbsAkoDatum.join(", ")]);
    for (const [pole, hod] of Object.entries(pr.nezname || {})) if (hod && hod.length) op.push([nm, "nezname-hodnoty", pole + ": " + hod.join(", ")]);
  }
  if (K.ct) {
    for (const z of K.ct.zavazky.filter(z => z.hlavny === "CHYBA_V_PLANE")) op.push(["Záväzky", "chyba-v-plane", z.id + " nemá úlohu v pláne"]);
    if (K.ct.planBezZavazku.length) op.push(["Plán", "bez-zavazku", "Kód v pláne bez záväzku: " + K.ct.planBezZavazku.join(", ")]);
  }
  if (K.dep) {
    for (const o of K.dep.osireleZIssue) op.push(["Issue Log", "osirely-dep", o.issue + " odkazuje na " + o.dep + ", ktorá v Dependency Logu nie je"]);
    for (const z of K.dep.zavislosti) if ((z.osireleVazby || []).length) op.push(["Dependency Log", "osirela-vazba", z.id + ": väzba " + z.osireleVazby.join(", ") + " nie je v pláne ani v záväzkoch"]);
  }
  return op;
}

// Fázy a skupiny z modelu (nie z aktuálneho profilu) — uzavretá snímka ostane sama sebou.
function repXlsxBalik(X, K){
  const wb = X.utils.book_new(), m = K.model, Q = K.qa, fazy = m.fazy || [], view = K.view, us = K.usudok || {}, protokoly = K.protokoly || {};
  const profil = { skupiny: m.skupiny || [] };
  const pridaj = (meno, ws) => X.utils.book_append_sheet(wb, ws, meno);
  const p = [["Program", view.nazov || ""], ["Stav ku dňu", repXlsxDatum(m.stavKuDnu)], ["Cieľový termín", repXlsxDatum(m.cielovyTermin)],
    ["Postup programu", repXlsxPct(m.program.pct), m.program.metoda], ["Oblasti s oneskoreným míľnikom", m.pocty.oneskorene, "z " + m.pocty.drahy + " oblastí"]];
  if (Q) {
    p.push([], ["KPI dohľadu kvality", "Hodnota", "Poznámka"]);
    for (const k of Q.kpi) p.push([k.popis, k.prepis ? k.hodnota : +k.hodnota, k.prepis ? "vypočítané " + k.vypocitane + " — upravené úsudkom QA" : k.sub]);
    p.push([], ["Dimenzia", "RAG", "Komentár", "Návrh z dát", "Úsudok QA prebil návrh"]);
    for (const d of Q.rag) p.push([d.nazov, d.farba ? REP_RAG[d.farba] : "—", d.komentar || "", d.navrh ? REP_RAG[d.navrh.farba] + " — " + d.navrh.dovod : "len úsudok", d.prebite ? "áno" : ""]);
    p.push([], ["Celkový stav (QA)", Q.naratiV]);
  }
  pridaj("Prehľad", repXlsxHarok(X, ["Údaj", "Hodnota", "Poznámka", "", ""], p, [34, 22, 70, 50, 14]));
  const pz = (us && us.poznamky) || {};
  pridaj("Oblasti", repXlsxHarok(X, ["Skupina", "Oblasť", "Úloha v pláne", "%", "Metóda %"].concat(fazy.flatMap(f => [f.kluc + " dátum", f.kluc + " stav"])).concat(["Poznámka", "Zdroj poznámky"]),
    m.drahy.filter(d => !d.chyba).map(d => {
      const r = [((profil.skupiny || []).find(s => s.kluc === d.skupina) || {}).nazov || "", d.kratky, d.nazov, repXlsxPct(d.pct), d.pctMetoda || ""];
      for (const f of fazy) { const x = d.fazy[f.kluc]; r.push(x ? repXlsxDatum(x.datum) : "", !x ? "—" : x.hotove ? "hotové" : x.oneskorene ? "oneskorené (" + x.dniPoTermine + " d)" : "plánované"); }
      r.push(pz[d.kluc] || d.poznamka || repAutoPoznamka(d, fazy).text, pz[d.kluc] ? "ručne" : d.poznamka ? "profil" : "auto");
      return r;
    })));
  const mil = [];
  for (const d of m.drahy) if (!d.chyba) for (const f of fazy) { const x = d.fazy[f.kluc]; if (x) for (const mi of x.milniky)
    mil.push([d.kratky, f.kluc, mi.uid, mi.nazov, repXlsxDatum(mi.datum), repXlsxPct(mi.pct), mi.milnik ? "áno" : "nie", mi.pct >= 100 ? "áno" : "",
      mi.pct < 100 && mi.datum && mi.datum < m.stavKuDnu ? repDni(mi.datum, m.stavKuDnu) : "", mi.kriticka && mi.pct < 100 ? "áno" : "", mi.rezervaDni == null ? "" : mi.rezervaDni]); }
  pridaj("Míľniky", repXlsxHarok(X, ["Oblasť", "Fáza", "UID", "Úloha", "Dátum", "%", "Míľnik v pláne", "Hotové", "Dní po termíne", "Kritický", "Rezerva (dni)"], mil, [16, 8, 8, 50, 12, 8, 10, 8, 10, 9, 10]));
  // R13: kritická cesta a blízko kritickej — celý zoznam (strana ho môže stránkovať)
  if (m.kriticka && m.kriticka.polozky.length) pridaj("Kritická cesta", repXlsxHarok(X, ["Termín", "Oblasť", "Fáza", "UID", "Úloha", "Míľnik", "%", "Rezerva (dni)", "Stav"],
    m.kriticka.polozky.map(x => [repXlsxDatum(x.datum), x.oblast, x.faza, x.uid, x.nazov, x.milnik ? "áno" : "", repXlsxPct(x.pct), x.rezervaDni, repKritickaStav(x)]), [12, 16, 8, 8, 50, 8, 8, 10, 16]));
  if (Q && Q.issue.length) {
    const hv = new Set(Q.kluceOtazky.map(z => z.kluc)), pohybZ = new Map(((Q.pohyb || {}).riadky || []).map(p => [p.kluc, p]));
    pridaj("Issue Log", repXlsxHarok(X, ["★", "ID", "Oblasť", "Kategória", "Popis", "Dopad", "Priorita", "Riešiteľ", "Cieľový dátum", "Cieľový dátum (text)", "Stav", "Aktívny", "Eskalované na", "Riešenie / akcia", "Ďalšie kroky", "Oblasť v profile", "Nezapočítané do KPI", "Posledný záznam denníka", "Dní bez pohybu"],
      Q.issue.map(z => [hv.has(z.kluc) ? "★" : "", z.id, (z.oblast || []).join(", "), z.kategoria || "", z.popis || "", z.dopad || "", REP_PRIORITA_TXT[z.prioritaKluc] || z.priorita || "",
        z.riesitel || "", repXlsxDatum(z.termin), z.terminText || "", z.stav || "", z.aktivny ? "áno" : "nie", z.eskalacia || "", z.riesenie || "", z.dalsieKroky || "",
        z.oblastProfil || "", z.anotacia && z.anotacia.nezapocitat ? "áno — " + (z.anotacia.nezapocitat.dovod || "") : ""].concat((p => [p ? repXlsxDatum(p.posledny) : "", p && p.dniBezPohybu != null ? p.dniBezPohybu : ""])(pohybZ.get(z.kluc)))),
      [4, 14, 16, 14, 60, 30, 10, 18, 12, 16, 12, 8, 16, 40, 50, 22, 30, 14, 10]));
    const dn = Q.issue.flatMap(z => (z.dennik || []).map(e => [z.id || "", repXlsxDatum(e.datum), e.text]));
    if (dn.length) pridaj("Denník problémov", repXlsxHarok(X, ["ID", "Dátum", "Záznam"], dn, [14, 12, 90]));
  }
  if (Q) pridaj("Register zistení", repZisteniaHarok(X, Q.zistenia, false));
  if (K.ct) pridaj("Záväzky", repXlsxHarok(X, ["ID", "Dodávka", "Oblasť (tracker)", "Brána", "Záväzok", "Baseline", "Posun oproti baseline (d)", "Úloha v pláne", "UID", "Koniec v pláne", "%", "Δ dní", "Stav", "Príznaky", "Ručný prepis / dôvod"],
    K.ct.zavazky.map(z => [z.id, z.dodavka || "", z.oblastCt || "", z.brana || "", repXlsxDatum(z.commit), repXlsxDatum(z.baseline), z.posunOprotiBaseline == null ? "" : z.posunOprotiBaseline,
      z.uloha ? z.uloha.nazov : "", z.uloha ? z.uloha.uid : "", z.uloha ? repXlsxDatum(z.uloha.finish) : "", z.uloha ? repXlsxPct(z.uloha.pct) : "", z.deltaDni == null ? "" : z.deltaDni,
      REP_CT_POPIS[z.hlavny], z.priznaky.map(x => REP_CT_POPIS[x]).join(", "), z.prepis ? REP_CT_POPIS[z.prepis.stav] + " — " + z.prepis.dovod : ""]),
    [10, 30, 16, 8, 12, 12, 10, 40, 8, 12, 8, 8, 22, 30, 30]));
  if (K.dep) pridaj("Závislosti", repXlsxHarok(X, ["DEP ID", "Názov", "Typ", "Poskytovateľ", "Príjemca", "Väzba na plán", "Potrebné do", "Prisľúbené k", "Stav", "Dopad", "Príznaky", "Míľniky v pláne", "Dní do potreby"],
    K.dep.zavislosti.map(z => [z.id, z.nazov || "", z.typ || "", z.poskytovatel || "", z.prijemca || "", (z.vazba || []).join("; "), repXlsxDatum(z.potrebne), repXlsxDatum(z.prislub),
      z.stav || "", z.dopad || "", z.priznaky.join(", "), z.milniky.map(x => x.nazov + " (" + repDMR(x.finish) + ")").join("; "), z.dniDoPotreby == null ? "" : z.dniDoPotreby]),
    [10, 36, 14, 18, 18, 18, 12, 12, 12, 10, 30, 40, 10]));
  if (K.zmeny) {
    const Z = K.zmeny, rz = [];
    const riadok = (typ, x, pred, ter, dni) => rz.push([typ, x.oblast || "", x.faza || "", x.uid, x.nazov, pred, ter, dni == null ? "" : dni, x.pct == null ? "" : repXlsxPct(x.pct)]);
    for (const x of Z.novoOneskorene) riadok("Novo oneskorené", x, repXlsxDatum(x.predtym), repXlsxDatum(x.teraz), x.dni);
    for (const x of Z.posuny) riadok(x.dni > 0 ? "Posun" : "Uvoľnenie", x, repXlsxDatum(x.predtym), repXlsxDatum(x.teraz), x.dni);
    for (const x of Z.regresie) riadok("Regresia (−" + x.pokles + " b.)", x, repXlsxPct(x.pctPred), repXlsxPct(x.pct), null);
    for (const x of Z.dokoncene) riadok("Dokončené", x, "", repXlsxDatum(x.teraz), null);
    for (const x of Z.noveMilniky) riadok("Nový míľnik", x, "", repXlsxDatum(x.teraz), null);
    for (const x of Z.odobrateMilniky) riadok("Odobratý míľnik", x, repXlsxDatum(x.predtym), "", null);
    rz.push([], ["Porovnanie", "predtým k " + repDMR(Z.pred.stavKuDnu), "teraz k " + repDMR(Z.teraz.stavKuDnu), "", "Prahy: posun ≥ " + Z.prahy.posunDni + " dní, pokles ≥ " + Z.prahy.poklesBodov + " b."]);
    rz.push(["Rozsah", "úlohy " + Z.rozsah.ulohyPred + " → " + Z.rozsah.ulohyTeraz, "míľniky " + Z.rozsah.milnikyPred + " → " + Z.rozsah.milnikyTeraz, "",
      "Nové kódy: " + (Z.rozsah.kodyPridane.join(", ") || "—") + " · odobraté: " + (Z.rozsah.kodyOdobrate.join(", ") || "—")]);
    pridaj("Zmeny", repXlsxHarok(X, ["Zmena", "Oblasť", "Fáza", "UID", "Úloha", "Predtým", "Teraz", "Δ dní", "%"], rz, [18, 16, 8, 8, 50, 14, 14, 8, 8]));
  }
  if (K.trend) pridaj("Trend", repXlsxHarok(X, ["Oblasť", "Fáza"].concat(K.trend.body.map(b => "k " + repDMR(b.stavKuDnu))).concat(["Posun spolu (dni)"]),
    K.trend.riadky.map(r => [r.kratky, r.faza].concat(r.seria.map(repXlsxDatum)).concat([r.spolu]))));
  if (K.baseline) pridaj("Baseline", repXlsxHarok(X, ["Oblasť", "Fáza", "Baseline (k " + repDMR(K.baseline.baseline.stavKuDnu) + ")", "Teraz", "Sklz (dni)", "Stav"],
    K.baseline.riadky.map(r => [r.kratky, r.faza, repXlsxDatum(r.seria[0]), repXlsxDatum(r.seria[r.seria.length - 1]), r.spolu, r.hotove ? "hotové" : r.oneskorene ? "po termíne" : ""]), [16, 8, 14, 12, 10, 14]));
  if (Q && Q.ragTrend) pridaj("Vývoj RAG", repXlsxHarok(X, ["Dimenzia"].concat(Q.ragTrend.body.map(b => "k " + repDMR(b))).concat(["Teraz", "Oproti minulému"]),
    Q.ragTrend.riadky.map(r => [r.nazov].concat(r.seria.map(f => (f ? REP_RAG[f] : ""))).concat([r.teraz ? REP_RAG[r.teraz] : "", r.zmena == null ? "" : r.zmena > 0 ? "zhoršenie" : r.zmena < 0 ? "zlepšenie" : "bez zmeny"]))));
  const finX = repFinancie(us.financie);
  if (finX) pridaj("Financie", repXlsxHarok(X, ["Zložka", "Suma (" + finX.mena + ")", "Podiel"],
    finX.polozky.map(p => [p.popis, p.suma, finX.sucet > 0 ? { t: "n", v: p.suma / finX.sucet, z: "0.0 %" } : ""])
      .concat([[], ["Súčet zložiek", finX.sucet, ""], [finX.popisCelku + (finX.rucny ? " (zadané ručne)" : ""), finX.celok, ""], ["Rozdiel", finX.rozdiel, ""]]), [40, 16, 10]));
  if (K.zmenyRegistrov) {
    const nm = { issue: "Issue Log", ct: "Záväzky", dep: "Závislosti" };
    pridaj("Zmeny v registroch", repXlsxHarok(X, ["Register", "ID", "Zmena", "Predtým", "Teraz", "Popis"],
      K.zmenyRegistrov.zmeny.map(z => [nm[z.reg], z.id, z.zmena, z.predtym, z.teraz, z.popis]), [12, 14, 22, 14, 14, 70]));
  }
  // diagnostika (R12) len zapnutá — tie isté tabuľky ako na stranách, čísla ako čísla
  for (const s of (view.snimky || []).filter(x => repSnimkaVolitelna(x.kluc) && x.zahrnuta))
    pridaj(s.kluc === "qa-diag-dovera" ? "Diagnostika — dôvera" : "Diagnostika — signály", repXlsxHarok(X, s.tabulka.stlpce.map(c => c.n),
      s.tabulka.riadky.map(r => r.b.map(v => (/^-?\d+$/.test(v) ? +v : v))), s.tabulka.stlpce.map(c => Math.max(8, Math.round(c.w * 140)))));
  if (Q) for (const h of repOpzHarky(X, K)) { if (h.overenia) (wb.repOverenia = wb.repOverenia || [])[wb.SheetNames.length] = h.overenia; pridaj(h.meno, h.ws); }
  if (K.stat) for (const [meno, ws] of repStatXlsxHarky(X, K.stat, K.view)) pridaj(meno, ws);     // štatistiky (R18)
  pridaj("Na opravu pre PMO", repXlsxHarok(X, ["Zdroj", "Kód", "Popis"], repNaOpravu(K, protokoly), [16, 18, 100]));
  return wb;
}

// Čo SheetJS nezapíše: ukotvená hlavička, tlač na šírku strany, overenie
// údajov (šablóny). Doplní sa do XML hárkov cez fflate.
function repXlsxDopln(F, u8, overenia){
  const files = F.unzipSync(u8), dec = new TextDecoder(), enc = new TextEncoder();
  for (const p of Object.keys(files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))) {
    let sx = dec.decode(files[p]);
    sx = sx.includes("<sheetPr") ? sx.replace(/<sheetPr([^>]*)\/>/, '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>') : sx.replace(/(<worksheet[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
    sx = sx.replace(/<sheetView workbookViewId="0"\/>/, '<sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView>');
    const dv = overenia && overenia[+p.match(/sheet(\d+)\.xml$/)[1] - 1];
    if (dv && dv.length) sx = sx.replace("<pageMargins", '<dataValidations count="' + dv.length + '">' + dv.join("") + "</dataValidations><pageMargins");
    sx = sx.replace(/(<pageMargins[^>]*\/>)/, '$1<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>');
    files[p] = enc.encode(sx);
  }
  return F.zipSync(files);
}
function repXlsxStlpec(c){ let s = ""; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }

// ── 21. Šablóny vstupov (§4.6) — z tých istých definícií ako import ─
// Stĺpce s osobnými údajmi, ktoré import predvolene vynecháva, šablóna nemá.
function repSablonaStlpce(druh, volby){
  const st = REP_REGISTRE[druh].stlpce.filter(s => !(s.osoba && s.predvolene === false));
  if (druh !== "ct") return st;
  const dod = (volby && volby.dodavatelia && volby.dodavatelia.length) ? volby.dodavatelia : ["Dodávateľ 1", "Dodávateľ 2", "Dodávateľ 3"];
  const i = st.findIndex(s => s.kluc === "baseline") + 1;
  return st.slice(0, i).concat(dod.map(d => ({ kluc: "commit", nazov: "Commit " + d, typ: "datum" }))).concat(st.slice(i));
}
const REP_SABLONA_HAROK = { issue: "Issue Log", ct: "Commitments", dep: "Dependency Log", zistenia: "Register zistení" };
function repSablonaXlsx(X, F, druh, volby){
  const def = REP_REGISTRE[druh], st = repSablonaStlpce(druh, volby);
  const brany = (volby && volby.brany && volby.brany.length) ? volby.brany : ["TEST", "E2E", "PROD"];
  const wb = X.utils.book_new();
  const ws = X.utils.aoa_to_sheet([st.map(s => s.nazov)]);
  st.forEach((s, c) => { ws[X.utils.encode_cell({ r: 0, c })].s = REP_XLSX_HLAVA; });
  ws["!cols"] = st.map(s => ({ wch: s.typ === "datum" ? 13 : /popis|zistenie|odporucanie|nazov|poznamka|dalsie|riesenie|dopad|buduce|dod$/.test(s.kluc) ? 40 : 16 }));
  ws["!margins"] = { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 };
  X.utils.book_append_sheet(wb, ws, REP_SABLONA_HAROK[druh]);
  const xe = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const dv = [];
  st.forEach((s, c) => {
    const rng = repXlsxStlpec(c) + "2:" + repXlsxStlpec(c) + "2000";
    const hodnoty = s.ciselnik ? REP_CISELNIKY[s.ciselnik].map(p => p.nazov) : s.kluc === "brana" ? brany : s.kluc === "krit" ? ["Áno", "Nie"] : null;
    if (hodnoty) dv.push('<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Hodnota mimo zoznamu" error="' +
      xe(("Vyberte zo zoznamu: " + hodnoty.join(", ")).slice(0, 225)) + '" sqref="' + rng + '"><formula1>"' + xe(hodnoty.join(",")) + '"</formula1></dataValidation>');
    else if (s.typ === "datum") dv.push('<dataValidation type="date" operator="greaterThan" allowBlank="1" showErrorMessage="1" errorTitle="Dátum" error="Zadajte dátum, napríklad 30.6.2026. Text ako ASAP alebo TBD patrí do poznámky." sqref="' + rng + '"><formula1>36526</formula1></dataValidation>');
  });
  const pokyny = [[def.nazov + " — pokyny k šablóne"], [""],
    ["Hlavička je v 1. riadku. Stĺpce nepremenúvajte — import ich hľadá podľa názvu."],
    ["Povinné stĺpce: " + st.filter(s => s.povinny).map(s => s.nazov).join(", ") + "."],
    ["Stĺpce s rozbaľovacím zoznamom prijmú len hodnotu zo zoznamu. Dátumy píšte ako dátum (30.6.2026); text ako ASAP alebo TBD patrí do poznámky."],
    ["Viac hodnôt v jednej bunke (oblasti, väzby, ID) oddeľte bodkočiarkou (;)."],
    ["ID je jedinečné a po zrušení záznamu sa znova nepoužije."]];
  if (druh === "ct") pokyny.push(["Každá dodávka má jeden riadok na bránu (" + brany.join(" / ") + "). Jeden dodávateľ = jeden stĺpec Commit; prázdna bunka = dodávateľ za bránu nezodpovedá, „x“ = nedodáva, „dodané“ = splnené."]);
  if (druh === "dep") pokyny.push(["Stavy: Identifikovaná → Dohodnutá → V riešení → (Ohrozená | Blokuje) → Splnená | Zrušená. Poskytovateľ vypĺňa Prisľúbené k a Stav, PMO ostatné stĺpce; aktualizácia týždenne."]);
  if (druh === "zistenia") pokyny.push(["Register zistení sa vedie v portáli. Import pridá len zistenia s ID, ktoré register ešte nemá; existujúce záznamy neprepíše."]);
  const wp = X.utils.aoa_to_sheet(pokyny); wp["!cols"] = [{ wch: 120 }];
  X.utils.book_append_sheet(wb, wp, "Pokyny");
  return repXlsxDopln(F, new Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" })), { 0: dv });
}

// ── 22. PDF z layoutu (§9.5) — ten istý obraz ako náhľad a PPTX ──
// Písmo Liberation Sans z faktura_pdf.js (metricky = Arial); pri témach
// s Calibri sa text zúži, aby sedel do rámov počítaných pre Calibri.
// Písmo je podmnožina (143 znakov: latinka, slovenská a česká diakritika, § ° € ‰)
// — nemá ani pomlčku „—“, tri bodky, typografické úvodzovky, šípky či ✓. Znak,
// ktorý písmo nemá, by v PDF ticho zmizol; preto náhrada podľa tabuľky, potom
// základné písmeno bez diakritiky, inak „?“ (vidno, že tam niečo bolo).
const REP_PDF_ZNAKY = { "—": "-", "–": "-", "…": "...", "“": "\"", "„": "\"", "”": "\"", "‘": "'", "’": "'", "‚": "'", "•": "-", "·": "-", "×": "x",
  "→": "->", "←": "<-", "↑": "^", "↓": "v", "−": "-", "≥": ">=", "≤": "<=", "⚠": "!", "✓": "OK", "√": "OK", "◆": "*", "◇": "*", "♦": "*", "○": "o", "□": "o", "▾": "-", "▼": "-", "★": "*", "Δ": "+/-",
  "\u00a0": " ", "\u202f": " ", "\u2009": " " };
function repPdfText(s, ma){
  let o = "";
  for (const c of String(s)) {
    if (!ma || ma(c)) { o += c; continue; }
    const n = REP_PDF_ZNAKY[c];
    if (n != null) { o += n; continue; }
    const z = c.normalize("NFD")[0];
    o += z !== c && ma(z) ? z : "?";
  }
  return o;
}
function repPdf(jsPDF, layout, fp){
  const doc = new jsPDF({ unit: "in", format: [layout.vyska, layout.sirka], orientation: "landscape", compress: true });
  if (!fp || !fp.registrujFont(doc)) throw new Error("písmo pre PDF sa nenačítalo — PDF by nemalo diakritiku");
  doc.setFont("LibSans", "normal");
  const cm = (((doc.internal.getFont() || {}).metadata || {}).cmap || {}).unicode;
  const ma = cm && cm.codeMap ? c => c.codePointAt(0) < 127 || !!cm.codeMap[c.codePointAt(0)] : null;
  const hs = layout.font === "Arial" ? 1 : 0.93;
  const rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  layout.strany.forEach((st, i) => {
    if (i) doc.addPage([layout.vyska, layout.sirka], "landscape");
    doc.setFillColor(...rgb(layout.bg)); doc.rect(0, 0, layout.sirka, layout.vyska, "F");
    for (const p of st.prvky) {
      if (p.t === "rect") {
        if (!p.fill && !p.line) continue;
        const styl = p.fill && p.line ? "FD" : p.fill ? "F" : "S";
        if (p.fill) doc.setFillColor(...rgb(p.fill));
        if (p.line) { doc.setDrawColor(...rgb(p.line)); doc.setLineWidth((p.lw || 0.75) / 72); }
        if (p.r) doc.roundedRect(p.x, p.y, p.w, p.h, p.r, p.r, styl); else doc.rect(p.x, p.y, p.w, p.h, styl);
      } else if (p.t === "line") {
        doc.setDrawColor(...rgb(p.color)); doc.setLineWidth((p.lw || 0.75) / 72);
        if (p.dash) doc.setLineDashPattern([0.042, 0.031], 0);
        doc.line(p.x1, p.y1, p.x2, p.y2);
        if (p.dash) doc.setLineDashPattern([], 0);
      } else if (p.t === "mark") {
        doc.setFillColor(...rgb(p.fill)); doc.setDrawColor(...rgb(p.line)); doc.setLineWidth((p.lw || 1) / 72);
        const r = p.s / 2;
        if (p.tvar === "stvorec") doc.rect(p.x - r, p.y - r, p.s, p.s, "FD");
        else if (p.tvar === "kosostvorec") { const k = r * 1.15; doc.lines([[k, k], [-k, k], [-k, -k]], p.x, p.y - k, [1, 1], "FD", true); }
        else doc.circle(p.x, p.y, r, "FD");
      } else if (p.t === "kolac") {
        // výseč ako mnohouholník (oblúk po ≤ 4°), rovnaký začiatok a smer ako SVG a PPTX
        const sum = p.diely.reduce((s, d) => s + d.v, 0);
        let a = -Math.PI / 2;
        for (const d of p.diely) {
          if (!(d.v > 0)) continue;
          const da = d.v / sum * 2 * Math.PI, n = Math.max(2, Math.ceil(da / (Math.PI / 45)));
          const body = [[p.cx, p.cy]];
          for (let k = 0; k <= n; k++) body.push([p.cx + p.r * Math.cos(a + da * k / n), p.cy + p.r * Math.sin(a + da * k / n)]);
          const rel = body.slice(1).map((b, k) => [b[0] - body[k][0], b[1] - body[k][1]]);
          doc.setFillColor(...rgb(d.farba)); doc.setDrawColor(...rgb(p.okraj || layout.bg)); doc.setLineWidth(1 / 72);
          doc.lines(rel, p.cx, p.cy, [1, 1], "FD", true);
          a += da;
        }
      } else if (p.t === "text") {
        doc.setFont("LibSans", p.bold ? "bold" : "normal");
        doc.setFontSize(p.pt); doc.setTextColor(...rgb(p.color));
        const riadky = Array.isArray(p.s) ? p.s : [String(p.s)];
        const lh = (p.lh || 1.2) * p.pt / 72, blok = riadky.length * lh;
        const top = p.valign === "t" ? p.y : p.valign === "b" ? p.y + p.h - blok : p.y + (p.h - blok) / 2;
        riadky.forEach((r0, j) => {
          const r = repPdfText(r0, ma), w = doc.getTextWidth(r) * hs;
          const x = p.align === "c" ? p.x + (p.w - w) / 2 : p.align === "r" ? p.x + p.w - w : p.x;
          doc.text(r, x, top + j * lh + (lh - p.pt / 72) / 2 + 0.8 * p.pt / 72, { baseline: "alphabetic", horizontalScale: hs });
        });
      }
    }
  });
  return doc;
}

// ── 23. E-mail (§9.5): telo zo súhrnu reportu, nie vlastný výpočet ─
function repEmlSprava(K){
  if (K.lenStat) return repStatLenEmlSprava(K);
  const view = K.view, ex = view.snimky.find(s => s.typ === "exec"), na = view.snimky.find(s => s.typ === "najblizsie"), Q = K.qa;
  const predmet = (view.nazov || "Program") + " — stav k " + repDMR(view.stavKuDnu);
  const body = [];
  if (ex) body.push(["Stav programu", [ex.naratiV]]);
  if (K.zmeny) {
    const S = K.zmeny.sumar;
    body.push(["Od minulého reportu (" + repDMR(K.zmeny.pred.stavKuDnu) + ")", ["Postup programu: " + S.postupPred + " % → " + S.postupTeraz + " %",
      "Posunuté míľniky: " + S.posunute + (S.uvolnene ? " (uvoľnené " + S.uvolnene + ")" : ""), "Novo oneskorené: " + S.novoOneskorene, "Dokončené míľniky: " + S.dokoncene]
      .concat(K.zmeny.posuny.filter(p => p.dni > 0).slice(0, 3).map(p => p.oblast + (p.faza ? " " + p.faza : "") + ": +" + p.dni + " dní (" + repDMR(p.teraz) + ")"))]);
  }
  if (K.baseline) {
    const sk = K.baseline.riadky.filter(r => r.spolu > 0).sort((a, b) => b.spolu - a.spolu);
    body.push(["Proti baseline (" + repDMR(K.baseline.baseline.stavKuDnu) + ")", ["Míľniky so sklzom: " + sk.length]
      .concat(sk.slice(0, 3).map(r => r.kratky + " " + r.faza + ": +" + r.spolu + " dní (" + repDMR(r.seria[r.seria.length - 1]) + ")"))]);
  }
  if (ex && ex.pozornost.length) body.push(["Vyžaduje pozornosť", ex.pozornost.slice(0, 10).map(p => p.kratky + ": " + p.dovod)]);
  if (na && na.polozky && na.polozky.length) body.push(["Najbližšie míľniky", na.polozky.slice(0, 8).map(p => repDM(p.datum) + " " + p.kratky + " — " + p.faza)]);
  if (Q) {
    const P = Q.pohyb && Q.pohyb.sDennikom ? Q.pohyb : null;
    body.push(["Dohľad kvality", Q.kpi.map(k => k.popis + ": " + k.hodnota + (k.prepis ? " (upravené QA)" : ""))
      .concat(P ? ["Pohyb v problémoch: pohnuté " + (P.odMinula ? "od " + repDMR(P.od) : "za 7 dní") + " " + P.pohnute + ", bez pohybu " + P.prah + "+ dní " + P.bezPohybu + ", bez záznamu " + P.bezZaznamu] : [])]);
    const minule = k => { const r = Q.ragTrend && Q.ragTrend.riadky.find(x => x.kluc === k); return r && r.pred && r.pred !== r.teraz ? " (minule " + REP_RAG[r.pred] + ")" : ""; };
    body.push(["Hodnotenie RAG", Q.rag.map(d => d.nazov + ": " + (d.farba ? REP_RAG[d.farba] : "—") + minule(d.kluc) + (d.komentar ? " — " + d.komentar : ""))]);
  }
  const text = body.map(([n, r]) => n + "\n" + r.map(x => (r.length > 1 ? "• " : "") + x).join("\n")).join("\n\n") + "\n";
  const html = '<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt">' + body.map(([n, r]) => "<p><b>" + repEsc(n) + "</b></p>" +
    (r.length > 1 ? "<ul>" + r.map(x => "<li>" + repEsc(x) + "</li>").join("") + "</ul>" : "<p>" + repEsc(r[0] || "") + "</p>")).join("") + "</div>";
  return { predmet, text, html };
}

// ── 24. HTML report (§9.5): strany SVG a obsah, nič viac ──────────
// Nenesie appku, registre ani plán — len to, čo je v reporte (minimalizácia).
function repHtmlReport(casti, meta){
  const css = "body{margin:0;font-family:Calibri,Carlito,Arial,sans-serif;background:#e8e6e1;color:#222}" +
    "nav{position:fixed;top:0;left:0;bottom:0;width:240px;overflow:auto;background:#fff;border-right:1px solid #ccc;padding:12px;box-sizing:border-box;font-size:13px}" +
    "nav h1{font-size:15px;margin:0 0 4px}nav p{margin:0 0 10px;color:#666}nav b{display:block;margin:10px 0 4px;color:#444}nav a{display:block;color:#1f3864;text-decoration:none;padding:2px 0}" +
    "main{margin-left:240px;padding:16px}section{max-width:1280px;margin:0 auto 18px;background:#fff;box-shadow:0 1px 4px #0003}section svg{display:block;width:100%;height:auto}" +
    "@media (max-width:800px){nav{position:static;width:auto;border:0}main{margin:0;padding:8px}}" +
    "@media print{@page{size:13.333in 7.5in;margin:0}nav{display:none}main{margin:0;padding:0}section{box-shadow:none;margin:0;break-after:page}body{background:#fff}}";
  let nav = "", telo = "", n = 0;
  for (const c of casti) {
    if (!c.layout.strany.length) continue;
    nav += "<b>" + repEsc(c.nazov) + "</b>";
    for (const st of c.layout.strany) {
      n++;
      nav += '<a href="#s' + n + '">' + repEsc(st.nadpis || st.kluc) + "</a>";
      telo += '<section id="s' + n + '">' + repSvgStrana(c.layout, st) + "</section>";
    }
  }
  return "<!doctype html><html lang=\"sk\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>" + repEsc((meta.nazov || "Report") + " — " + repDMR(meta.stavKuDnu)) + "</title><style>" + css + "</style></head><body>" +
    "<nav><h1>" + repEsc(meta.nazov || "Report") + "</h1><p>Stav k " + repEsc(repDMR(meta.stavKuDnu)) + (meta.koncept ? " · PRACOVNÁ VERZIA" : "") + "</p>" + nav + "</nav><main>" + telo + "</main></body></html>";
}

// ═══ 25. UI kola R2: register zistení, úsudok QA ═════════════════
function repDnes(){ return new Date().toISOString().slice(0, 10); }
function repOsobaMeno(id){ const o = ((typeof B2B !== "undefined" && B2B.d && B2B.d.osoby) || []).find(x => x.id === id); return o ? o.meno || "" : ""; }
function repMojeId(){ const o = b2bMojaOsoba(); return o ? o.id : null; }
const REP_RAG_HEX = { zelena: "1D9E75", oranzova: "BA7517", cervena: "E24B4A" };
function repRagCip(f){ return f ? '<span style="display:inline-block;padding:1px 8px;border-radius:9px;background:#' + REP_RAG_HEX[f] + ';color:#fff;font-size:12px;font-weight:600">' + esc(REP_RAG[f]) + "</span>" : ""; }

// ── Register zistení (§4.3): vedie sa v portáli, ID dáva systém, zmazanie = zrušenie s dôvodom
async function repNacitajRegister(){
  const rz = await b2bEdge("rep_register_nacitaj", { program: REP.program.id, druh: "zistenia" });
  REP.registre.zistenia = { verzia: rz.verzia || 0, obsah: rz.obsah || repZisteniaPrazdny(), zmenene: false };
}
function repZisteniaHtml(){
  // Staršia verzia (z histórie) sa zobrazí len na čítanie, s možnosťou obnovy (R10).
  const R = REP.registre.zistenia, C = REP.zistCitanie, doc = C ? C.obsah : R.obsah, pis = !C && repMozemPisat() && REP.program.stav !== "archiv" && !repJeUzky();
  const opt = (zoz, v, prazdne) => (prazdne ? '<option value="">' + prazdne + "</option>" : "") + zoz.map(p => '<option value="' + p.kluc + '"' + (p.kluc === v ? " selected" : "") + ">" + esc(p.nazov) + "</option>").join("");
  const riadky = doc.riadky.map((z, i) => ({ z, i }));
  const akt = riadky.filter(x => x.z.stav !== "zrusene"), zrus = riadky.filter(x => x.z.stav === "zrusene");
  const sumar = z => {
    const fz = z.zavaznost === "critical" ? "var(--neg)" : z.zavaznost === "high" ? "var(--warn,#b7791f)" : "var(--muted)";
    return '<b>' + esc(z.id) + '</b> <span style="color:' + fz + ';font-weight:600">' + esc(REP_PRIORITA_TXT[z.zavaznost] || "bez závažnosti") + '</span> · ' + esc(REP_STAV_ZIST_TXT[z.stav] || z.stav || "") +
      (z.oblast ? " · " + esc(z.oblast) : "") + (z.termin ? " · do " + esc(repDMR(z.termin)) : z.terminText ? " · " + esc(z.terminText) : "") +
      '<div style="margin:2px 0 0;font-weight:normal">' + esc(z.zistenie || "(bez textu)") + "</div>";
  };
  const pole = (i, k, nazov, z, typ) => '<div class="mfield" style="flex:1;min-width:' + (typ === "area" ? 260 : 160) + 'px"><label>' + nazov + "</label>" +
    (typ === "area" ? '<textarea rows="3" style="' + REP_TEXTAREA + '" onchange="repZistUprav(' + i + ",'" + k + "',this.value)\">" + esc(z[k] || "") + "</textarea>"
      : '<input' + (typ === "date" ? ' type="date"' : "") + ' value="' + esc(z[k] || "") + '" onchange="repZistUprav(' + i + ",'" + k + "',this.value)\">") + "</div>";
  const vyber = (i, k, nazov, zoz, z, prazdne) => '<div class="mfield" style="flex:1;min-width:140px"><label>' + nazov + '</label><select onchange="repZistUprav(' + i + ",'" + k + "',this.value)\">" + opt(zoz, z[k], prazdne) + "</select></div>";
  const karta = ({ z, i }) => {
    const kto = z.upravil ? repOsobaMeno(z.upravil) : "", meta = '<div class="csub" style="margin:6px 0 0">' + (z.zdroj === "import" ? "z importu · " : "") + (z.upravene ? "upravené " + esc(repDMR(String(z.upravene).slice(0, 10))) : "") + (kto ? " · " + esc(kto) : "") + "</div>";
    if (!pis) return '<div class="card" style="padding:8px 12px;margin-bottom:6px">' + sumar(z) + (z.odporucanie ? '<div class="csub" style="margin:4px 0 0">Odporúčanie: ' + esc(z.odporucanie) + "</div>" : "") + "</div>";
    return '<details class="card" style="padding:8px 12px;margin-bottom:6px"' + (REP.zistOtvorene === i ? " open" : "") + '><summary style="cursor:pointer">' + sumar(z) + "</summary>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + pole(i, "oblast", "Oblasť", z) + vyber(i, "zavaznost", "Závažnosť", REP_CISELNIKY.priorita, z, "—") +
      vyber(i, "stav", "Stav", REP_CISELNIKY.stavZistenia.filter(p => p.kluc !== "zrusene"), z) + pole(i, "termin", "Termín", z, "date") + pole(i, "zodpovednost", "Zodpovednosť", z) + "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' + pole(i, "zistenie", "Zistenie (QA)", z, "area") + pole(i, "odporucanie", "Odporúčanie / nápravné opatrenie", z, "area") + "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' + vyber(i, "sulad", "Súlad s metodikou", REP_CISELNIKY.sulad, z, "—") + pole(i, "suladKomentar", "Komentár k súladu", z) + "</div>" +
      pole(i, "buduce", "Odporúčanie pre budúce projekty", z, "area") +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' + meta + '<div style="display:flex;gap:6px"><button class="aabtn" onclick="repZistZrus(' + i + ')">Zrušiť zistenie</button>' +
      '<button class="aabtn" onclick="repZistVymaz(' + i + ')">Vymazať</button></div></div></details>';
  };
  const hlav = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin:0 2px 10px">' +
    '<div><button class="aabtn" onclick="repZistOdist()">‹ ' + esc(REP.program.nazov) + '</button> <b style="margin-left:6px">Register zistení</b> <span class="csub" style="margin:0">' +
    (R.verzia ? "verzia " + R.verzia : "zatiaľ neuložený") + '</span> <span id="repZistStav" class="csub" style="margin:0;color:var(--neg)">' + (R.zmenene ? "· neuložené zmeny" : "") + "</span></div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (pis ? '<button class="aabtn" onclick="repZistNove()">+ Nové zistenie</button>' +
      '<label class="aabtn" style="cursor:pointer">Import z Excelu<input type="file" accept=".xlsx,.xlsm" style="display:none" onchange="repImport(\'zistenia\', this)"></label>' : "") +
    '<button class="aabtn" onclick="repZisteniaExport()">⬇ XLSX</button>' + (pis ? '<button class="aabtn pri" onclick="repZistUloz()">Uložiť</button>' : "") + "</div></div>";
  const citanie = C ? '<div class="card" style="padding:8px 12px;margin-bottom:10px;border-color:var(--warn)"><b>Verzia ' + C.verzia + " z " + esc(repCasText(C.upravene)) + (repKtoMeno(C.upravil) ? " · " + esc(repKtoMeno(C.upravil)) : "") +
    ' — len na čítanie.</b><div style="display:flex;gap:6px;margin-top:6px">' + (repMozemPisat() && REP.program.stav !== "archiv" ? '<button class="aabtn pri" onclick="repZistObnovVerziu()">Obnoviť túto verziu</button>' : "") +
    '<button class="aabtn" onclick="REP.zistCitanie=null;repPrekresli()">Späť na aktuálnu</button></div></div>' : "";
  return hlav + citanie + repZistHistoriaHtml() + '<div class="csub" style="margin:0 2px 8px">ID (QA-nn) dáva systém a po zrušení či vymazaní sa znova nepoužije. Vymazané zistenie ostane v predošlých verziách registra. Import z Excelu pridá len zistenia s novým ID — to, čo je v portáli, neprepíše. ' +
    'Do QA reportu idú zistenia okrem zrušených; uzavretie reportu zamkne ich stav do snímky.</div>' +
    (akt.map(karta).join("") || '<div class="aempty">Register je prázdny.</div>') +
    (zrus.length ? '<details style="margin-top:10px"><summary class="csub" style="cursor:pointer">Zrušené (' + zrus.length + ')</summary>' + zrus.map(({ z, i }) =>
      '<div class="card" style="padding:8px 12px;margin:6px 0;opacity:.6">' + sumar(z) + '<div class="csub" style="margin:4px 0 0">Dôvod zrušenia: ' + esc(z.dovodZrusenia || "") + "</div>" +
      (pis ? '<button class="aabtn" onclick="repZistObnov(' + i + ')">Obnoviť</button>' : "") + "</div>").join("") + "</details>" : "");
}
function repZistZmena(i){
  const R = REP.registre.zistenia, z = R.obsah.riadky[i];
  z.upravil = repMojeId(); z.upravene = repDnes(); R.zmenene = true; REP.zistOtvorene = i;
  const el = document.getElementById("repZistStav"); if (el) el.textContent = "· neuložené zmeny";
}
function repZistUprav(i, k, v){
  const z = REP.registre.zistenia.obsah.riadky[i];
  if (!z) return;
  v = String(v == null ? "" : v).trim();
  if (k === "termin") { z.termin = repDatum(v) || null; if (z.termin) z.terminText = ""; }
  else z[k] = v;
  repZistZmena(i);
}
function repZistNove(){
  const R = REP.registre.zistenia, d = repZisteniaDalsieId(R.obsah);
  R.obsah.riadky.push({ id: d.id, oblast: "", zistenie: "", zavaznost: "medium", odporucanie: "", zodpovednost: "", termin: null, terminText: "", stav: "otvorene",
    sulad: "", suladKomentar: "", buduce: "", zdroj: "portal" });
  R.obsah.dalsieCislo = d.dalsieCislo;
  repZistZmena(R.obsah.riadky.length - 1);
  repPrekresli();
}
function repZistZrus(i){
  const z = REP.registre.zistenia.obsah.riadky[i];
  const dovod = prompt("Dôvod zrušenia zistenia " + z.id + " (ostane v histórii registra, ID sa znova nepoužije):", "");
  if (!dovod || !dovod.trim()) return;
  z.stav = "zrusene"; z.dovodZrusenia = dovod.trim();
  repZistZmena(i); REP.zistOtvorene = null; repPrekresli();
}
function repZistObnov(i){
  const z = REP.registre.zistenia.obsah.riadky[i];
  z.stav = "otvorene"; delete z.dovodZrusenia;
  repZistZmena(i); repPrekresli();
}
async function repZistUloz(){
  const R = REP.registre.zistenia;
  try {
    REP.pracuje = "Ukladám register zistení…"; repPrekresli();
    const d = await b2bEdge("rep_register_uloz", { program: REP.program.id, druh: "zistenia", verzia: R.verzia, obsah: R.obsah });
    R.verzia = d.verzia; R.zmenene = false; REP.pracuje = ""; REP.zistHist = null;
  } catch (e) {
    if (e.stav === 409) { REP.pracuje = ""; alert("Register medzitým uložil niekto iný. Načítam aktuálny stav — vaše neuložené úpravy treba zopakovať."); try { await repNacitajRegister(); } catch (e2) { repChyba(e2, "Register sa nepodarilo načítať"); return false; } repPrekresli(); return false; }
    repChyba(e, "Register sa nepodarilo uložiť"); return false;
  }
  repPrekresli();
  return true;
}
async function repZistOdist(){
  const R = REP.registre.zistenia;
  if (R.zmenene) {
    if (!confirm("Register má neuložené zmeny. Odísť bez uloženia?")) return;
    try { await repNacitajRegister(); } catch (e) { return repChyba(e, "Register sa nepodarilo načítať"); }
  }
  REP.zistOtvorene = null; REP.zistCitanie = null; REP.zistHist = null; REP.pohlad = REP.novy ? "novy" : "program"; repPrekresli();   // z nového reportu späť doň
}
// Import zistení z XLSX: zlúčenie do registra a uloženie (repZisteniaImport, N22).
async function repZisteniaZXlsx(r){
  const R = REP.registre.zistenia;
  if (R.zmenene) { REP.pracuje = ""; repPrekresli(); return alert("Register má neuložené zmeny — najprv ich uložte, potom importujte."); }
  const v = repZisteniaImport(R.obsah, r.riadky, repMojeId(), repDnes());
  REP.pohlad = "zistenia";
  if (!v.pridane) { REP.pracuje = ""; repPrekresli(); return alert("Žiadne nové zistenie — všetky ID zo súboru (" + v.preskocene + ") už register má alebo riadok nemá ID. Import existujúce záznamy neprepisuje."); }
  R.obsah = v.doc; R.zmenene = true;
  if (await repZistUloz()) alert("Pridané zistenia: " + v.pridane + (v.preskocene ? ". Preskočené (ID už v registri alebo bez ID): " + v.preskocene : "") + ".");
}
async function repZisteniaExport(){
  try {
    const X = await ensureXlsxStyle(), F = await ensureFflate(), wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, repZisteniaHarok(X, REP.registre.zistenia.obsah.riadky, true), "Register zistení");
    downloadBlob(new Blob([repXlsxDopln(F, new Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" })))], { type: REP_MIME.xlsx }),
      (REP.program.kod || "program") + "_RegisterZisteni_" + repDnes() + ".xlsx");
  } catch (e) { repChyba(e, "Export registra sa nepodaril"); }
}

// ── Prenos úsudku do nového cyklu (§6.8): ★, RAG, poznámky, výber ─
function repPrenesUsudok(po, z){
  const u = po.usudok || {}, o = {}, us = {};
  if ((u.kluceOtazky || []).length) us.kluceOtazky = u.kluceOtazky.slice();
  if (u.rag && Object.keys(u.rag).length) us.rag = JSON.parse(JSON.stringify(u.rag));
  if (u.poznamky && Object.keys(u.poznamky).length) us.poznamky = Object.assign({}, u.poznamky);
  if (u.financie && (u.financie.polozky || []).length) us.financie = JSON.parse(JSON.stringify(u.financie));
  if (Object.keys(us).length) { us.prenesene = { z }; o.usudok = us; }
  if (po.vyber && Object.keys(po.vyber).length) o.vyber = JSON.parse(JSON.stringify(po.vyber));
  if (po.tema) o.tema = po.tema;
  return o;
}
// Štatistiky minulého reportu ako bod: jeho vstup a jeho „dáta do“ (úsudok, inak stav ku dňu).
function repStatBodReportu(po, c){
  const id = (po.vstupy || {}).stat;
  return id ? { stat: id, statDo: repDatum((((po.usudok || {}).stat) || {}).do) || c.stav_ku_dnu } : {};
}
// Porovnanie nového cyklu = vstupy predošlého cyklu k jeho stavu ku dňu; trend
// pokračuje bodmi predošlého cyklu (najviac 7 starších bodov + tento cyklus).
function repPrenesPorovnanie(po, pred){
  const V = po.vstupy || {};
  if (!V.plan) return {};
  const popis = "cyklus k " + repDMR(pred.stav_ku_dnu);
  const hod = repAnHodinySnimky((po.usudok || {}).cerpanie), navyse = Object.assign({}, V.register ? { register: V.register } : {}, hod != null ? { hodiny: hod } : {},
    V.md ? Object.assign({ md: V.md }, (po.usudok || {}).mdMesiac ? { mdMesiac: po.usudok.mdMesiac } : {}) : {}, repStatBodReportu(po, pred));
  const body = (((po.trend || {}).body) || []).concat([Object.assign({ plan: V.plan, stavKuDnu: pred.stav_ku_dnu, popis }, navyse)]);
  const videne = new Set(), uniq = [];
  for (const b of body) { const k = b.plan + "|" + b.stavKuDnu; if (!videne.has(k)) { videne.add(k); uniq.push(b); } }
  return { porovnanie: Object.assign({ plan: V.plan, stavKuDnu: pred.stav_ku_dnu, popis, issue: V.issue || null, ct: V.ct || null, dep: V.dep || null, cyklus: pred.id }, navyse, V.stat ? { statStav: pred.stav_ku_dnu } : {}),
    trend: { body: uniq.slice(-7) } };
}
function repUsudok(){ return REP.cyklusObsah.usudok = REP.cyklusObsah.usudok || {}; }
function repPreneseneOverene(){ delete repUsudok().prenesene; repPrekresli(); }
function repRagNastav(kluc, pole, v){
  const u = repUsudok(); u.rag = u.rag || {};
  const r = u.rag[kluc] = u.rag[kluc] || {};
  v = String(v || "").trim();
  if (pole === "komentar" && r.zdrojKomentara) { if (v) r.zdrojKomentara = repZdrojPoUprave(r.zdrojKomentara); else delete r.zdrojKomentara; }
  if (v) r[pole] = v; else delete r[pole];
  if (!Object.keys(r).length) delete u.rag[kluc];
  repPrekresli();
}
function repKpiPrepis(kluc, pole, v){
  const u = repUsudok(); u.kpiPrepisy = u.kpiPrepisy || {};
  const p = u.kpiPrepisy[kluc] = u.kpiPrepisy[kluc] || {};
  p[pole] = String(v || "").trim();
  if (!p.hodnota) delete u.kpiPrepisy[kluc];
  repPrekresli();
}
function repNastavQaNaratiV(text){ const u = repUsudok(); u.qaNaratiV = text.trim() ? { text: text.trim(), zdroj: repZdrojPoUprave(u.qaNaratiV && u.qaNaratiV.zdroj) } : null; }
function repHviezda(kluc, zap){
  const u = repUsudok(), s = new Set(u.kluceOtazky || []);
  if (zap) s.add(kluc); else s.delete(kluc);
  u.kluceOtazky = [...s];
  const el = document.getElementById("repHviezdyPocet"); if (el) el.textContent = String(s.size);
}

// Úsudok QA (§6.8): návrh z dát s dôvodom, rozhoduje QA; prepis KPI vždy s dôvodom.
function repRagMinule(Q, kluc){
  const T = Q.ragTrend, r = T && T.riadky.find(x => x.kluc === kluc);
  // pred = posledná známa farba (bod, kde dimenzia chýba, sa preskočí) — dátum k nej
  return r && r.pred ? "<br>minule (" + esc(repDMR(T.body[r.seria.lastIndexOf(r.pred)])) + "): " + repRagCip(r.pred) : "";
}
function repKrokUsudokQa(K){
  const Q = K.qa;
  if (!Q) return '<div class="card" style="padding:10px 14px"><b>Dohľad kvality (QA)</b><div class="csub" style="margin:2px 0 0">QA hodnotenie sa ponúkne, keď report má Issue Log, záväzky alebo závislosti, alebo keď register zistení nie je prázdny.</div></div>';
  const us = REP.cyklusObsah.usudok || {}, ragUs = us.rag || {}, kp = us.kpiPrepisy || {};
  const rag = Q.rag.map(d => {
    const u = ragUs[d.kluc] || {}, bezDovodu = u.farba && d.navrh && u.farba !== d.navrh.farba && !u.komentar;
    return '<tr style="border-top:1px solid var(--line)"><td style="padding:6px 6px 6px 0;vertical-align:top"><b>' + esc(d.nazov) + '</b><div class="csub" style="margin:2px 0 0">' +
      (d.navrh ? "návrh z dát: " + repRagCip(d.navrh.farba) + " " + esc(d.navrh.dovod) : "dáta nehovoria — len úsudok QA") + repRagMinule(Q, d.kluc) + "</div></td>" +
      '<td style="vertical-align:top;padding-top:6px"><select onchange="repRagNastav(\'' + d.kluc + '\',\'farba\',this.value)"><option value="">' + (d.navrh ? "podľa návrhu" : "—") + "</option>" +
      Object.keys(REP_RAG).map(k => '<option value="' + k + '"' + (u.farba === k ? " selected" : "") + ">" + REP_RAG[k] + "</option>").join("") + "</select>" +
      (u.farba && d.navrh ? '<div><button class="aabtn" style="margin-top:4px" onclick="repRagPodlaNavrhu(\'' + d.kluc + '\')">použiť návrh</button></div>' : "") + "</td>" +
      '<td style="width:45%;vertical-align:top;padding-top:6px"><input value="' + esc(u.komentar || "") + '" placeholder="' + esc(d.navrh && !u.farba ? d.navrh.dovod : "komentár QA") + '" style="width:100%" onchange="repRagNastav(\'' + d.kluc + '\',\'komentar\',this.value)">' +
      (bezDovodu ? '<div style="color:var(--neg);font-size:12px">Farba sa líši od návrhu — napíšte dôvod.</div>' : "") +
      (u.zdrojKomentara ? '<div class="csub" style="margin:0">' + esc(REP_ZDROJ_TXT[u.zdrojKomentara] || "") + "</div>" : "") + "</td></tr>";
  }).join("");
  const kpi = Q.kpi.map(k => {
    const p = kp[k.kluc] || {};
    return '<tr style="border-top:1px solid var(--line)"><td style="padding:4px 6px 4px 0">' + esc(k.popis) + '</td><td style="text-align:right;padding-right:10px"><b>' + esc(String(k.vypocitane)) + "</b></td>" +
      '<td><input style="width:80px" value="' + esc(p.hodnota || "") + '" placeholder="' + esc(String(k.vypocitane)) + '" onchange="repKpiPrepis(\'' + k.kluc + '\',\'hodnota\',this.value)">' +
      (p.hodnota ? '<div><button class="aabtn" style="margin-top:4px;white-space:nowrap" onclick="repKpiVypocitane(\'' + k.kluc + '\')">použiť vypočítané</button></div>' : "") + "</td>" +
      '<td style="width:50%"><input style="width:100%" value="' + esc(p.dovod || "") + '" placeholder="dôvod prepisu" onchange="repKpiPrepis(\'' + k.kluc + '\',\'dovod\',this.value)">' +
      (p.hodnota && !p.dovod ? '<div style="color:var(--neg);font-size:12px">Prepis bez dôvodu — doplňte ho.</div>' : "") + "</td></tr>";
  }).join("");
  const auto = repQaNaratiV(Object.assign({}, Q, { model: K.model, il: K.il, ct: K.ct, dep: K.dep }), Object.fromEntries(Q.kpi.map(k => [k.kluc, k.hodnota])));
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Hodnotenie QA (RAG)</b><div class="csub" style="margin:2px 0 6px">Návrh farby je z dát a s dôvodom; kde dáta nehovoria, rozhoduje len QA. Farba iná než návrh potrebuje komentár — vo výstupe je označená „úsudok QA“.</div>' +
    '<table style="width:100%;border-collapse:collapse">' + rag + "</table></div>" +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Celkový stav (QA)</b>' + (us.qaNaratiV && us.qaNaratiV.zdroj && us.qaNaratiV.zdroj !== "rucne" ? ' <span class="csub" style="margin:0">· ' + esc(REP_ZDROJ_TXT[us.qaNaratiV.zdroj] || "") + "</span>" : "") +
    '<div class="csub" style="margin:2px 0 6px">Prázdne pole = automatický text z výsledných hodnôt dlaždíc.</div>' +
    '<textarea rows="4" style="' + REP_TEXTAREA + '" placeholder="' + esc(auto) + '" onchange="repNastavQaNaratiV(this.value)">' + esc(us.qaNaratiV && us.qaNaratiV.text || "") + "</textarea></div>" +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>KPI dohľadu kvality</b><div class="csub" style="margin:2px 0 6px">Vypočítanú hodnotu môže QA prepísať len s dôvodom; výstup ukáže prepis s hviezdičkou a vypočítanú hodnotu pod ním.</div>' +
    '<table style="width:100%;border-collapse:collapse"><tr class="csub"><th style="text-align:left">KPI</th><th>Vypočítané</th><th style="text-align:left">Prepis</th><th style="text-align:left">Dôvod</th></tr>' + kpi + "</table></div>" +
    repDiagKartaHtml(K) + repIssueTabulkaHtml(K);
}

// ═══ 26. Zmeny, trend a financie (kolo R3a; NAVRH §6.7, §6.8, §9.2) ═══
// Porovnanie dvoch snímok plánu je po UID (premenovanie úlohu neodpojí, N2).
// „Novo oneskorené“ = po termíne k stavu tejto snímky a NIE po termíne k stavu
// predošlej (generátor 4.0 porovnával predošlý termín s dnešným stavom, N12).
const REP_ZMENY_PRAHY = { posunDni: 7, poklesBodov: 10 };

function repOblastUloh(plan, profil){
  const strom = repStrom(plan), korene = new Map(), mapa = new Map();
  for (const ob of profil.oblasti || []) for (const uid of ob.uids || []) korene.set(uid, ob);
  for (const u of plan.ulohy) {
    let x = u.uid, ob = null;
    while (x != null && !ob) { ob = korene.get(x) || null; x = strom.rodic.get(x); }
    if (ob) mapa.set(u.uid, ob);
  }
  return mapa;
}
function repFazaUlohy(u, profil){ const f = (profil.fazy || []).find(f => repFazaZhoda(u, f)); return f ? f.kluc : ""; }

// pred/teraz: { plan, stavKuDnu, model, popis? }
function repZmeny(pred, teraz, profil, volby){
  const pr = Object.assign({}, REP_ZMENY_PRAHY, (profil.metriky && profil.metriky.zmeny) || {}, volby || {});
  const P = new Map(pred.plan.ulohy.map(u => [u.uid, u])), N = new Map(teraz.plan.ulohy.map(u => [u.uid, u]));
  const obN = repOblastUloh(teraz.plan, profil), obP = repOblastUloh(pred.plan, profil);
  const meno = (u, mapa) => { const o = mapa.get(u.uid); return o ? (o.kratky || repKratky(o.nazov)) : ""; };
  const jeMilnik = u => !u.suhrn && (!!u.milnik || !!repFazaUlohy(u, profil));
  const poTermine = (u, stav) => !!(u && u.finish && u.pct < 100 && stav && u.finish < stav);
  const posuny = [], novoOneskorene = [], dokoncene = [], regresie = [], noveMilniky = [], odobrateMilniky = [];
  for (const u of teraz.plan.ulohy) {
    const p = P.get(u.uid), mil = jeMilnik(u);
    const z = { uid: u.uid, nazov: u.nazov, oblast: meno(u, obN), faza: repFazaUlohy(u, profil), teraz: u.finish || null, pct: u.pct };
    if (mil) {
      if (!p) {
        noveMilniky.push(z);
        if (poTermine(u, teraz.stavKuDnu)) novoOneskorene.push(Object.assign({ predtym: null, dni: null, novy: true }, z));
      } else {
        const dd = p.finish && u.finish ? repDni(p.finish, u.finish) : null;
        if (dd != null && Math.abs(dd) >= pr.posunDni) posuny.push(Object.assign({ predtym: p.finish, dni: dd, hotove: u.pct >= 100, poTermine: poTermine(u, teraz.stavKuDnu) }, z));
        if (p.pct < 100 && u.pct >= 100) dokoncene.push(z);
        if (poTermine(u, teraz.stavKuDnu) && !poTermine(p, pred.stavKuDnu)) novoOneskorene.push(Object.assign({ predtym: p.finish, dni: dd }, z));
      }
    }
    if (p && (u.suhrn || mil) && p.pct - u.pct >= pr.poklesBodov) regresie.push(Object.assign({ pctPred: p.pct, pokles: p.pct - u.pct }, z));
  }
  for (const p of pred.plan.ulohy) if (!N.has(p.uid) && jeMilnik(p)) odobrateMilniky.push({ uid: p.uid, nazov: p.nazov, oblast: meno(p, obP), faza: repFazaUlohy(p, profil), predtym: p.finish || null });
  const pole = profil.polia && profil.polia.kodZavazku;
  const kody = plan => { const s = new Set(); if (pole) for (const u of plan.ulohy) for (const t of repTokeny(u.polia[pole])) { const k = repKanonKod(t); if (k && !/^N\/?A$/.test(k)) s.add(k); } return s; };
  const kP = kody(pred.plan), kN = kody(teraz.plan);
  const rozsah = { ulohyPred: pred.plan.ulohy.length, ulohyTeraz: teraz.plan.ulohy.length,
    pridane: teraz.plan.ulohy.filter(u => !P.has(u.uid)).length, odobrate: pred.plan.ulohy.filter(u => !N.has(u.uid)).length,
    milnikyPred: pred.plan.ulohy.filter(jeMilnik).length, milnikyTeraz: teraz.plan.ulohy.filter(jeMilnik).length,
    noveMilniky: noveMilniky.length, odobrateMilniky: odobrateMilniky.length,
    kodyPridane: [...kN].filter(k => !kP.has(k)).sort(), kodyOdobrate: [...kP].filter(k => !kN.has(k)).sort() };
  const fazy = profil.fazy || [], posl = fazy.length ? fazy[fazy.length - 1].kluc : null;
  const mP = new Map(pred.model.drahy.filter(d => !d.chyba).map(d => [d.kluc, d]));
  const oblasti = [];
  for (const d of teraz.model.drahy.filter(d => !d.chyba)) {
    const p = mP.get(d.kluc);
    if (!p) continue;
    const rn = posl && d.fazy[posl], rp = posl && p.fazy[posl];
    oblasti.push({ kluc: d.kluc, kratky: d.kratky, pctPred: p.pct, pctTeraz: d.pct, delta: d.pct - p.pct,
      poslednaPred: rp ? rp.datum : null, poslednaTeraz: rn ? rn.datum : null,
      posunPoslednej: rp && rn && rp.datum && rn.datum ? repDni(rp.datum, rn.datum) : null, dokoncena: p.pct < 100 && d.pct >= 100 });
  }
  oblasti.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.kratky.localeCompare(b.kratky));
  posuny.sort((a, b) => Math.abs(b.dni) - Math.abs(a.dni) || String(a.oblast).localeCompare(String(b.oblast)) || a.uid - b.uid);
  novoOneskorene.sort((a, b) => String(a.teraz).localeCompare(String(b.teraz)) || a.uid - b.uid);
  regresie.sort((a, b) => b.pokles - a.pokles || a.uid - b.uid);
  dokoncene.sort((a, b) => String(a.teraz).localeCompare(String(b.teraz)) || a.uid - b.uid);
  return { pred: { stavKuDnu: pred.stavKuDnu, popis: pred.popis || "" }, teraz: { stavKuDnu: teraz.stavKuDnu }, prahy: pr,
    posuny, novoOneskorene, dokoncene, regresie, noveMilniky, odobrateMilniky, rozsah, oblasti,
    sumar: { posunute: posuny.filter(x => x.dni > 0).length, uvolnene: posuny.filter(x => x.dni < 0).length, novoOneskorene: novoOneskorene.length,
      dokoncene: dokoncene.length, regresie: regresie.length, postupPred: pred.model.program.pct, postupTeraz: teraz.model.program.pct,
      oblastiHore: oblasti.filter(o => o.delta > 0).length, oblastiDole: oblasti.filter(o => o.delta < 0).length } };
}

// Trend (§6.7): séria reprezentantov oblasť × fáza cez body zoradené podľa
// stavu ku dňu, nie podľa popisu (G:5517). Posledný bod je tento cyklus.
function repTrend(body, profil){
  const B = body.slice().sort((a, b) => (a.stavKuDnu < b.stavKuDnu ? -1 : a.stavKuDnu > b.stavKuDnu ? 1 : 0));
  if (B.length < 2) return null;
  const fazy = profil.fazy || [], mapy = B.map(b => new Map(b.model.drahy.filter(d => !d.chyba).map(d => [d.kluc, d])));
  const riadky = [];
  for (const d of B[B.length - 1].model.drahy.filter(d => !d.chyba)) for (const f of fazy) {
    const seria = mapy.map(m => { const x = m.get(d.kluc), r = x && x.fazy[f.kluc]; return r && r.datum ? r.datum : null; });
    const idx = seria.map((v, i) => (v ? i : -1)).filter(i => i >= 0);
    if (idx.length < 2) continue;
    const kroky = []; let prev = null;
    for (const v of seria) { if (!v) { kroky.push(null); continue; } kroky.push(prev ? repDni(prev, v) : 0); prev = v; }
    const r = d.fazy[f.kluc];
    riadky.push({ kluc: d.kluc, kratky: d.kratky, faza: f.kluc, seria, kroky, spolu: repDni(seria[idx[0]], seria[idx[idx.length - 1]]),
      hotove: !!(r && r.hotove), oneskorene: !!(r && r.oneskorene) });
  }
  riadky.sort((a, b) => Math.abs(b.spolu) - Math.abs(a.spolu) || a.kratky.localeCompare(b.kratky) || a.faza.localeCompare(b.faza));
  return { body: B.map(b => ({ stavKuDnu: b.stavKuDnu, popis: b.popis || "" })), riadky, posunute: riadky.filter(r => r.spolu !== 0).length };
}

// Zmeny v registroch medzi dvoma importmi (§6.7, QA balík). Identita = ID záznamu.
function repZmenyRegistrov(pred, teraz){
  const z = [], txt = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  // identita = kluc importu (duplicitné ID dostanú „#2“), inak by sa prvý riadok
  // porovnal s posledným a vznikli by zmeny, ktoré neexistujú
  const id = r => r.kluc || repNorm(r.id);
  if (pred.issue && teraz.issue) {
    const P = new Map(pred.issue.filter(r => r.id).map(r => [id(r), r])), N = new Set(teraz.issue.filter(r => r.id).map(id));
    const vaha = { critical: 0, high: 1, medium: 2, low: 3 };
    for (const r of teraz.issue) {
      if (!r.id) continue;
      const p = P.get(id(r)), popis = txt(r.popis).slice(0, 140), v = vaha[r.prioritaKluc] ?? 4;
      if (!p) { if (r.aktivny) z.push({ reg: "issue", id: r.id, druh: "nove", zmena: "Nový problém", predtym: "", teraz: REP_PRIORITA_TXT[r.prioritaKluc] || r.priorita || "", popis, vaha: v }); continue; }
      if (p.aktivny && !r.aktivny) z.push({ reg: "issue", id: r.id, druh: "uzavrete", zmena: "Uzavretý", predtym: p.stav || "", teraz: r.stav || "", popis, vaha: 10 + v });
      else if (!p.aktivny && r.aktivny) z.push({ reg: "issue", id: r.id, druh: "znovu", zmena: "Znova otvorený", predtym: p.stav || "", teraz: r.stav || "", popis, vaha: v });
      if (r.aktivny && p.prioritaKluc && r.prioritaKluc && p.prioritaKluc !== r.prioritaKluc)
        z.push({ reg: "issue", id: r.id, druh: "priorita", zmena: (vaha[r.prioritaKluc] < vaha[p.prioritaKluc] ? "Vyššia" : "Nižšia") + " priorita", predtym: REP_PRIORITA_TXT[p.prioritaKluc], teraz: REP_PRIORITA_TXT[r.prioritaKluc], popis, vaha: v + 1 });
      if (r.aktivny && p.termin && r.termin && p.termin !== r.termin) {
        const d = repDni(p.termin, r.termin);
        z.push({ reg: "issue", id: r.id, druh: "termin", zmena: "Termín " + (d > 0 ? "+" : "") + d + " d", predtym: repDMR(p.termin), teraz: repDMR(r.termin), popis, vaha: v + 2, dni: d });
      }
    }
    for (const p of pred.issue) if (p.id && p.aktivny && !N.has(id(p))) z.push({ reg: "issue", id: p.id, druh: "zmiznute", zmena: "Chýba v novom importe", predtym: p.stav || "", teraz: "", popis: txt(p.popis).slice(0, 140), vaha: 5 });
  }
  if (pred.ct && teraz.ct) {
    const P = new Map(pred.ct.filter(r => r.kod).map(r => [r.kod, r])), N = new Set(teraz.ct.filter(r => r.kod).map(r => r.kod));
    for (const r of teraz.ct) {
      if (!r.kod) continue;
      const p = P.get(r.kod), popis = txt(r.dodavka || r.oblast).slice(0, 100);
      if (!p) { z.push({ reg: "ct", id: r.id, druh: "nove", zmena: "Nový záväzok", predtym: "", teraz: r.commit ? repDMR(r.commit) : "bez dátumu", popis, vaha: 6 }); continue; }
      if (!p.dodane && r.dodane) z.push({ reg: "ct", id: r.id, druh: "dodane", zmena: "Dodané", predtym: p.commit ? repDMR(p.commit) : "", teraz: "dodané", popis, vaha: 12 });
      if (p.commit && r.commit && p.commit !== r.commit) { const d = repDni(p.commit, r.commit); z.push({ reg: "ct", id: r.id, druh: "termin", zmena: "Záväzok " + (d > 0 ? "+" : "") + d + " d", predtym: repDMR(p.commit), teraz: repDMR(r.commit), popis, vaha: d > 0 ? 3 : 8, dni: d }); }
      else if (p.commit && !r.commit) z.push({ reg: "ct", id: r.id, druh: "bez", zmena: "Dátum záväzku zmizol", predtym: repDMR(p.commit), teraz: "", popis, vaha: 4 });
    }
    for (const p of pred.ct) if (p.kod && !N.has(p.kod)) z.push({ reg: "ct", id: p.id, druh: "zmiznute", zmena: "Chýba v novom importe", predtym: p.commit ? repDMR(p.commit) : "", teraz: "", popis: txt(p.dodavka || p.oblast).slice(0, 100), vaha: 7 });
  }
  if (pred.dep && teraz.dep) {
    const P = new Map(pred.dep.filter(r => r.id).map(r => [id(r), r]));
    for (const r of teraz.dep) {
      if (!r.id) continue;
      const p = P.get(id(r)), popis = txt(r.nazov).slice(0, 100);
      if (!p) { if (r.aktivny !== false) z.push({ reg: "dep", id: r.id, druh: "nove", zmena: "Nová závislosť", predtym: "", teraz: r.stav || "", popis, vaha: 6 }); continue; }
      if (p.stavKluc !== r.stavKluc) z.push({ reg: "dep", id: r.id, druh: "stav", zmena: "Stav", predtym: p.stav || "", teraz: r.stav || "", popis, vaha: r.stavKluc === "blokuje" || r.stavKluc === "ohrozena" ? 0 : 9 });
      if (p.prislub && r.prislub && p.prislub !== r.prislub) { const d = repDni(p.prislub, r.prislub); z.push({ reg: "dep", id: r.id, druh: "termin", zmena: "Prísľub " + (d > 0 ? "+" : "") + d + " d", predtym: repDMR(p.prislub), teraz: repDMR(r.prislub), popis, vaha: d > 0 ? 2 : 8, dni: d }); }
    }
  }
  z.sort((a, b) => a.vaha - b.vaha || String(a.reg).localeCompare(String(b.reg)) || String(a.id).localeCompare(String(b.id)));
  const pocet = (reg, druh) => z.filter(x => x.reg === reg && (!druh || x.druh === druh)).length;
  return { zmeny: z, sumar: { noveIssue: pocet("issue", "nove"), uzavrete: pocet("issue", "uzavrete"), znovu: pocet("issue", "znovu"), priorita: pocet("issue", "priorita"),
    terminIssue: pocet("issue", "termin"), zavazky: pocet("ct"), zavislosti: pocet("dep") }, porovnane: { issue: !!(pred.issue && teraz.issue), ct: !!(pred.ct && teraz.ct), dep: !!(pred.dep && teraz.dep) } };
}

// Financie (§6.8, D8): zložky z úsudku cyklu, celok súčtom alebo ručne,
// rozdiel svieti. V kóde žiadne predvolené sumy.
const REP_FIN_PALETA = ["1F3864", "2E75B6", "70AD47", "FFC000", "C00000", "7030A0", "00B0F0", "A5A5A5"];
function repFinancie(f){
  if (!f || !(f.polozky || []).length) return null;
  const polozky = f.polozky.map((p, i) => {
    const h = String(p.farba || "").replace("#", "");
    return { popis: String(p.popis || ""), suma: Number(p.suma) || 0, farba: /^[0-9A-Fa-f]{6}$/.test(h) ? h.toUpperCase() : REP_FIN_PALETA[i % REP_FIN_PALETA.length] };
  });
  const sucet = Math.round(polozky.reduce((s, p) => s + p.suma, 0) * 100) / 100;
  const rucny = f.celkom != null && f.celkom !== "" && Number.isFinite(Number(f.celkom));
  const celok = rucny ? Number(f.celkom) : sucet;
  return { nadpis: f.nadpis || "Prehľad stavu čerpania finančných prostriedkov", mena: f.mena || "EUR", popisCelku: f.popisCelku || "Celkový rozpočet",
    polozky, sucet, celok, rucny, rozdiel: Math.round((celok - sucet) * 100) / 100 };
}
function repSuma(v){ const n = Math.round(Number(v) || 0), s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); return (n < 0 ? "-" : "") + s; }

// Snímky R3a — skladá ich view-model, nie zapisovač (§3.4).
function repZmenySnimky(k, vybrane){
  const s = [], Z = k.zmeny;
  if (Z) {
    s.push({ kluc: "zmeny", typ: "zmeny", nazov: "Čo sa zmenilo od minula", zahrnuta: vybrane("zmeny"),
      zmeny: { pred: Z.pred, teraz: Z.teraz, sumar: Z.sumar, prahy: Z.prahy, oblasti: Z.oblasti.filter(o => o.delta || o.posunPoslednej), posuny: Z.posuny } });
    const R = Z.rozsah, pm = (a, b) => (a ? "+" + a : "0") + " / " + (b ? "−" + b : "0");
    s.push({ kluc: "podstatne", typ: "tabulka", nazov: "Podstatné zmeny v projekte", zahrnuta: vybrane("podstatne"), kicker: "Report zmien", nadpis: "Podstatné zmeny v projekte",
      sumar: [{ popis: "Úlohy (pridané / odobraté)", hodnota: pm(R.pridane, R.odobrate), akcent: "textSec" }, { popis: "Míľniky (nové / odobraté)", hodnota: pm(R.noveMilniky, R.odobrateMilniky), akcent: "textSec" },
        { popis: "Kódy záväzkov (nové / odobraté)", hodnota: pm(R.kodyPridane.length, R.kodyOdobrate.length), akcent: "textSec" },
        { popis: "Novo oneskorené", hodnota: String(Z.sumar.novoOneskorene), akcent: Z.sumar.novoOneskorene ? "red" : "green" }, { popis: "Regresie postupu", hodnota: String(Z.sumar.regresie), akcent: Z.sumar.regresie ? "amber" : "green" }],
      tabulka: repTabPodstatne(Z) });
  }
  if (k.trend) s.push({ kluc: "trend", typ: "tabulka", nazov: "Trend míľnikov", zahrnuta: vybrane("trend"), kicker: "Trend míľnikov", nadpis: "Posuny termínov cez verzie plánu",
    sumar: [{ popis: "Verzie v trende", hodnota: String(k.trend.body.length), akcent: "textSec" }, { popis: "Míľniky s posunom", hodnota: String(k.trend.posunute), akcent: k.trend.posunute ? "amber" : "green" },
      { popis: "Najväčší sklz", hodnota: k.trend.riadky.length && k.trend.riadky[0].spolu > 0 ? "+" + k.trend.riadky[0].spolu + " d" : "—", akcent: "red" }],
    tabulka: repTabTrend(k.trend) });
  if (k.baseline) s.push(repBaselineSnimka(k.baseline, vybrane));
  return s;
}
function repTabPodstatne(Z){
  const r = [], dt = d => (d ? repDMR(d) : "—");
  for (const x of Z.novoOneskorene) r.push({ b: ["Novo oneskorené", x.oblast, x.faza, x.nazov, dt(x.predtym), dt(x.teraz), x.novy ? "nový" : x.dni ? (x.dni > 0 ? "+" : "") + x.dni + " d" : "", x.pct + " %"], farby: { 0: "red" } });
  for (const x of Z.posuny) r.push({ b: [x.dni > 0 ? "Posun" : "Uvoľnenie", x.oblast, x.faza, x.nazov, dt(x.predtym), dt(x.teraz), (x.dni > 0 ? "+" : "") + x.dni + " d", x.pct + " %" + (x.poTermine ? " !" : "")], farby: { 0: x.dni > 0 ? "amber" : "green", 6: x.dni > 0 ? "red" : "green" } });
  for (const x of Z.regresie) r.push({ b: ["Regresia", x.oblast, x.faza, x.nazov, x.pctPred + " %", x.pct + " %", "−" + x.pokles + " b.", ""], farby: { 0: "amber" } });
  for (const x of Z.dokoncene) r.push({ b: ["Dokončené", x.oblast, x.faza, x.nazov, "", dt(x.teraz), "", "100 %"], farby: { 0: "green" } });
  for (const x of Z.noveMilniky) if (!Z.novoOneskorene.some(y => y.uid === x.uid)) r.push({ b: ["Nový míľnik", x.oblast, x.faza, x.nazov, "", dt(x.teraz), "", x.pct + " %"], farby: {} });
  for (const x of Z.odobrateMilniky) r.push({ b: ["Odobratý míľnik", x.oblast, x.faza, x.nazov, dt(x.predtym), "", "", ""], farby: { 0: "textSec" } });
  if (Z.rozsah.kodyPridane.length) r.push({ b: ["Nové kódy", "", "", Z.rozsah.kodyPridane.join(", "), "", "", "", ""], farby: {} });
  if (Z.rozsah.kodyOdobrate.length) r.push({ b: ["Odobraté kódy", "", "", Z.rozsah.kodyOdobrate.join(", "), "", "", "", ""], farby: {} });
  return { stlpce: [{ n: "Zmena", w: 0.12 }, { n: "Oblasť", w: 0.11 }, { n: "Fáza", w: 0.06 }, { n: "Úloha", w: 0.37 }, { n: "Predtým", w: 0.09 }, { n: "Teraz", w: 0.09 }, { n: "Δ", w: 0.07 }, { n: "%", w: 0.09 }],
    riadky: r, prazdne: "Od " + repDMR(Z.pred.stavKuDnu) + " sa v pláne nič podstatné nezmenilo (prahy: posun ≥ " + Z.prahy.posunDni + " dní, pokles ≥ " + Z.prahy.poklesBodov + " b.)." };
}
function repTabTrend(Tr){
  const n = Tr.body.length, wB = Math.min(0.11, 0.62 / n);
  const riadky = Tr.riadky.filter(r => r.spolu !== 0 || r.kroky.some(k => k));
  return { stlpce: [{ n: "Oblasť", w: 0.16 }, { n: "Fáza", w: 0.08 }].concat(Tr.body.map((b, i) => ({ n: i === n - 1 ? "Teraz" : repDM(b.stavKuDnu) + (b.stavKuDnu.slice(0, 4) !== Tr.body[n - 1].stavKuDnu.slice(0, 4) ? b.stavKuDnu.slice(2, 4) : ""), w: wB })))
      .concat([{ n: "Spolu", w: 1 - 0.24 - wB * n }]),
    riadky: riadky.map(r => ({ b: [r.kratky, r.faza].concat(r.seria.map(d => (d ? repDM(d) : "—"))).concat([(r.spolu > 0 ? "+" : "") + r.spolu + " d"]),
      farby: Object.assign({ [2 + n]: r.spolu > 0 ? "red" : r.spolu < 0 ? "green" : null }, Object.fromEntries(r.kroky.map((k, i) => [2 + i, k > 0 ? "red" : k < 0 ? "green" : null]))) })),
    prazdne: "Medzi verziami plánu sa žiadny fázový míľnik nepohol." };
}
function repQaZmenyRegistrovSnimka(ZR, vybrane){
  const S = ZR.sumar, nm = { issue: "Issue Log", ct: "Záväzky", dep: "Závislosti" };
  return { kluc: "qa-registre", typ: "qaTabulka", nazov: "QA: zmeny v registroch", zahrnuta: vybrane("qa-registre"), kicker: "Dohľad kvality", nadpis: "Zmeny v registroch od minulého reportu",
    sumar: [{ popis: "Nové problémy", hodnota: String(S.noveIssue), akcent: S.noveIssue ? "amber" : "green" }, { popis: "Uzavreté", hodnota: String(S.uzavrete), akcent: "green" },
      { popis: "Zmena priority", hodnota: String(S.priorita), akcent: "textSec" }, { popis: "Posun termínu (IL)", hodnota: String(S.terminIssue), akcent: S.terminIssue ? "amber" : "green" },
      { popis: "Záväzky / závislosti", hodnota: S.zavazky + " / " + S.zavislosti, akcent: "textSec" }],
    tabulka: { stlpce: [{ n: "Register", w: 0.1 }, { n: "ID", w: 0.1 }, { n: "Zmena", w: 0.15 }, { n: "Predtým", w: 0.11 }, { n: "Teraz", w: 0.11 }, { n: "Popis", w: 0.43 }],
      riadky: ZR.zmeny.map(x => ({ b: [nm[x.reg], x.id, x.zmena, x.predtym, x.teraz, x.popis], farby: { 2: x.druh === "uzavrete" || x.druh === "dodane" ? "green" : (x.dni > 0 || x.druh === "nove" || x.druh === "znovu" || x.druh === "zmiznute") ? "amber" : null } })),
      prazdne: "Medzi porovnávanými importmi sa v registroch nič nezmenilo." } };
}

// Tabuľka so sumárom je spoločná pre QA aj roadmapu.
REP_LAYOUTY.tabulka = REP_LAYOUTY.qaTabulka;

REP_LAYOUTY.zmeny = function(s, view, T){
  const A = repPrvky(T), Z = s.zmeny, S = Z.sumar, d = S.postupTeraz - S.postupPred;
  let y = repHlavicka(A, T, "Report zmien", "Čo sa zmenilo od minula", "predtým " + repDMR(Z.pred.stavKuDnu) + " → " + repDMR(Z.teraz.stavKuDnu));
  repDlazdice(A, T, [
    { popis: "Postup programu", hodnota: S.postupTeraz + " %", sub: "predtým " + S.postupPred + " % (" + (d >= 0 ? "+" : "") + d + " b.)", akcent: d < 0 ? "red" : "green" },
    { popis: "Posunuté míľniky", hodnota: String(S.posunute), sub: "≥ " + Z.prahy.posunDni + " dní · uvoľnené " + S.uvolnene, akcent: S.posunute ? "amber" : "green" },
    { popis: "Novo oneskorené", hodnota: String(S.novoOneskorene), sub: "po termíne k " + repDMR(Z.teraz.stavKuDnu), akcent: S.novoOneskorene ? "red" : "green" },
    { popis: "Dokončené míľniky", hodnota: String(S.dokoncene), sub: "od minulého reportu", akcent: "green" },
    { popis: "Oblasti ↑ / ↓", hodnota: S.oblastiHore + " / " + S.oblastiDole, sub: "zmena postupu", akcent: S.oblastiDole ? "amber" : "green" }], y, 0.85, view.farby);
  y += 0.85 + 0.3;
  const wL = 5.6, xR = REP_L + wL + 0.3, wR = REP_CW - wL - 0.3;
  A.text(REP_L, y, wL, 0.24, "ZMENY POSTUPU OBLASTÍ", { pt: 10, bold: true, color: T.textSec });
  A.text(xR, y, wR, 0.24, "NAJVÄČŠIE POSUNY MÍĽNIKOV", { pt: 10, bold: true, color: T.textSec });
  y += 0.3;
  const tO = { stlpce: [{ n: "Oblasť", w: 0.34 }, { n: "Predtým", w: 0.17 }, { n: "Teraz", w: 0.15 }, { n: "Δ", w: 0.12 }, { n: "Posledná fáza", w: 0.22 }],
    riadky: Z.oblasti.map(o => ({ b: [o.kratky, o.pctPred + " %", o.pctTeraz + " %", (o.delta > 0 ? "+" : "") + o.delta, o.posunPoslednej ? (o.posunPoslednej > 0 ? "+" : "") + o.posunPoslednej + " d" : ""],
      farby: { 3: o.delta < 0 ? "red" : o.delta > 0 ? "green" : null, 4: o.posunPoslednej > 0 ? "red" : o.posunPoslednej < 0 ? "green" : null } })), prazdne: "Postup oblastí sa nezmenil." };
  const tP = { stlpce: [{ n: "Oblasť", w: 0.2 }, { n: "Fáza", w: 0.1 }, { n: "Míľnik", w: 0.38 }, { n: "Nový termín", w: 0.17 }, { n: "Posun", w: 0.15 }],
    riadky: Z.posuny.map(p => ({ b: [p.oblast, p.faza, p.nazov, repDMR(p.teraz), (p.dni > 0 ? "+" : "") + p.dni + " d" + (p.poTermine ? " !" : "")], farby: { 4: p.dni > 0 ? "red" : "green" } })),
    prazdne: "Žiadny míľnik sa neposunul o " + Z.prahy.posunDni + " a viac dní." };
  const iO = repKresliTabulku(A, T, REP_L, y, wL, tO, 0, 6.85, 9), iP = repKresliTabulku(A, T, xR, y, wR, tP, 0, 6.85, 9);
  const zvysok = [];
  if (iO < tO.riadky.length) zvysok.push((tO.riadky.length - iO) + " oblastí");
  if (iP < tP.riadky.length) zvysok.push((tP.riadky.length - iP) + " posunov");
  A.text(REP_L, 6.95, REP_CW - 3.2, 0.18, zvysok.length ? "Nezobrazené: " + zvysok.join(", ") + " — celý zoznam je v XLSX a na strane Podstatné zmeny." : "Porovnanie podľa UID úloh; ! = míľnik po termíne.", { pt: 7.5, italic: true, color: T.textTer });
  A.text(REP_W - REP_L - 3, 6.95, 3, 0.18, "Zdroj: MS Project · dve snímky plánu", { pt: 7.5, italic: true, color: T.textTer, align: "r" });
  return [{ prvky: A.prvky, nadpis: s.nazov }];
};

REP_LAYOUTY.financie = function(s, view, T){
  const A = repPrvky(T), F = s.fin;
  let y = repHlavicka(A, T, "Financie", F.nadpis, "Stav " + repDMR(view.stavKuDnu));
  const dl = [{ popis: F.popisCelku + " (" + F.mena + ")", hodnota: repSuma(F.celok), sub: F.rucny ? "zadané ručne" : "súčet zložiek", farba: T.text }]
    .concat(F.polozky.slice(0, F.polozky.length > 5 ? 3 : 4).map(p => ({ popis: p.popis, hodnota: repSuma(p.suma), sub: F.mena, farba: p.farba })));
  if (F.polozky.length > 5) dl.push({ popis: "Ďalšie zložky (" + (F.polozky.length - 3) + ")", hodnota: repSuma(F.polozky.slice(3).reduce((a, p) => a + p.suma, 0)), sub: F.mena, akcent: "textSec" });
  repDlazdice(A, T, dl, y, 0.85, view.farby);
  y += 0.85 + 0.3;
  const kladne = F.polozky.filter(p => p.suma > 0), spolu = kladne.reduce((a, p) => a + p.suma, 0);
  const r = 1.95, cx = REP_L + 0.25 + r, cy = y + 0.35 + r;
  A.text(REP_L, y, 5.2, 0.24, "ROZPAD", { pt: 10, bold: true, color: T.textSec });
  if (spolu > 0) {
    A.prvky.push({ t: "kolac", cx, cy, r, okraj: T.bg, diely: kladne.map(p => ({ nazov: p.popis, v: p.suma, farba: p.farba })) });
    let a = -Math.PI / 2;
    for (const p of kladne) {
      const da = p.suma / spolu * 2 * Math.PI, m = a + da / 2;
      if (p.suma / spolu >= 0.06) A.text(cx + 0.62 * r * Math.cos(m) - 0.5, cy + 0.62 * r * Math.sin(m) - 0.13, 1, 0.26, Math.round(p.suma / spolu * 1000) / 10 + " %", { pt: 10, bold: true, color: T.white, align: "c" });
      a += da;
    }
  } else A.text(REP_L, y + 0.4, 5.2, 0.3, "Žiadna zložka nemá kladnú sumu — rozpad sa nedá nakresliť.", { pt: 11, color: T.textSec });
  const xL = REP_L + 5.4, wL = REP_W - REP_L - xL;
  A.text(xL, y, wL, 0.24, "ZLOŽKY", { pt: 10, bold: true, color: T.textSec });
  let yy = y + 0.35;
  const rh = Math.min(0.42, (6.4 - yy) / Math.max(1, F.polozky.length + 2));
  for (const p of F.polozky) {
    A.rect(xL, yy + rh / 2 - 0.09, 0.18, 0.18, { fill: p.farba });
    A.text(xL + 0.3, yy, wL - 2.9, rh, repSkrat(p.popis, wL - 2.9, 11, false, T.font), { pt: 11 });
    A.text(xL + wL - 2.55, yy, 1.75, rh, repSuma(p.suma) + " " + F.mena, { pt: 11, bold: true, align: "r" });
    A.text(xL + wL - 0.75, yy, 0.75, rh, spolu > 0 && p.suma > 0 ? Math.round(p.suma / spolu * 1000) / 10 + " %" : "—", { pt: 10, color: T.textSec, align: "r" });
    yy += rh;
  }
  A.line(xL, yy + 0.04, xL + wL, yy + 0.04, { color: T.border, lw: 0.75 });
  A.text(xL + 0.3, yy + 0.06, wL - 2.9, rh, "Súčet zložiek", { pt: 11, bold: true });
  A.text(xL + wL - 2.55, yy + 0.06, 1.75, rh, repSuma(F.sucet) + " " + F.mena, { pt: 11, bold: true, align: "r" });
  if (F.rozdiel) A.text(xL, yy + 0.1 + rh, wL, 0.4, repZalom(F.popisCelku + " " + repSuma(F.celok) + " " + F.mena + " sa líši od súčtu zložiek o " + repSuma(F.rozdiel) + " " + F.mena + ".", wL, 10, true, T.font, 2), { pt: 10, bold: true, color: T.red, valign: "t" });
  return [{ prvky: A.prvky, nadpis: s.nazov }];
};

// ═══ 27. UI kola R3a: porovnanie a trend, financie ════════════════
// Stav ku dňu staršej snímky plánu: z cyklu, ktorý ju použil (porovnanie
// prenesené z cyklu), inak dátum stavu v súbore plánu (datum_suboru).
function repStavVstupu(v){ return v ? (v.datum_suboru || String(v.nahrane || "").slice(0, 10)) : null; }
function repPorovnanieHtml(){
  const O = REP.cyklusObsah, por = O.porovnanie || {}, V = O.vstupy || {}, stav = REP.cyklus.stav_ku_dnu;
  const pis = REP.cyklus.stav === "koncept" && !REP.verziaSnimka && repMozemPisat();
  const lbl = v => esc(v.nazov_suboru + " · " + repDMR(repStavVstupu(v)));
  const vyber = (druh, nazov) => {
    const moz = REP.vstupy.filter(v => v.druh === druh && v.id !== V[druh]);
    if (!moz.length) return "";
    return '<div class="mfield" style="flex:1;min-width:220px"><label>' + nazov + '</label><select' + (pis ? "" : " disabled") + ' onchange="repNastavPorovnanie(\'' + druh + '\', this.value)"><option value="">— bez porovnania —</option>' +
      moz.map(v => '<option value="' + esc(v.id) + '"' + (por[druh] === v.id ? " selected" : "") + ">" + lbl(v) + "</option>").join("") + "</select></div>";
  };
  const plany = REP.vstupy.filter(v => v.druh === "plan" && v.id !== V.plan);
  const body = ((O.trend || {}).body) || [];
  const neskor = por.stavKuDnu && por.stavKuDnu >= stav;
  const trend = plany.map(v => {
    const b = body.find(x => x.plan === v.id), st = b ? b.stavKuDnu : repStavVstupu(v), zly = st >= stav;
    return '<label style="display:flex;gap:6px;align-items:center;padding:2px 0"><input type="checkbox"' + (b ? " checked" : "") + (pis && !zly ? "" : " disabled") +
      ' onchange="repTrendBod(\'' + esc(v.id) + '\', this.checked)"> ' + esc(v.nazov_suboru) + ' <span class="csub" style="margin:0">stav ' + esc(repDMR(st)) + (zly ? " — nie je pred týmto reportom" : "") + "</span></label>";
  }).join("");
  return '<div class="card" style="padding:10px 14px;margin-top:10px"><b>Porovnanie a trend</b><div class="csub" style="margin:2px 0 6px">Zmeny od minula a podstatné zmeny sa počítajú proti staršej snímke plánu po UID úloh, ' +
    'k jej vlastnému stavu ku dňu. Nový report si porovnanie a trend prevezme z reportu, ktorý pri založení vyberiete (predvolene predošlý).' + (por.plan ? " Teraz: <b>" + esc(repPorovnaniePopis(por)) + "</b>." : "") + "</div>" +
    (REP.porovnanieChyba ? '<div style="color:var(--neg);font-size:12px;margin-bottom:6px">Vstup porovnania sa nenačítal: ' + esc(REP.porovnanieChyba) + "</div>" : "") +
    (neskor ? '<div style="color:var(--neg);font-size:12px;margin-bottom:6px">Porovnávaná snímka má stav ku dňu ' + esc(repDMR(por.stavKuDnu)) + " — nie je staršia než report, zmeny sa nepočítajú.</div>" : "") +
    '<div style="display:flex;gap:10px;flex-wrap:wrap">' + vyber("plan", "Plán na porovnanie") + vyber("issue", "Issue Log na porovnanie") + vyber("ct", "Commitment Tracker na porovnanie") + vyber("dep", "Dependency Log na porovnanie") + (repAnJe(REP.profil) ? vyber("register", "Register projektu na porovnanie") : "") + "</div>" +
    (plany.length ? '<div class="csub" style="margin:6px 0 2px">' + (repAnJe(REP.profil) ? "Body trendu ukazovateľov — bod pridaný ručne nemá vlastný register ani čerpanie" : "Body trendu míľnikov") + " (tento report je vždy posledný):</div>" + trend : '<div class="csub">Zatiaľ je nahratý len jeden plán — trend a porovnanie potrebujú staršiu snímku plánu.</div>') +
    repStatPorovnanieRiadok(pis) + repBaselineRiadok(stav) + "</div>";
}
// Štatistiky v karte Porovnanie: s ktorým reportom sa porovnávajú. Prevezmú sa pri
// založení reportu; report založený skôr (alebo bez porovnania) si ich prevezme tlačidlom.
function repStatPorovnanieRiadok(pis){
  const O = REP.cyklusObsah, por = O.porovnanie || {};
  if (!(O.vstupy || {}).stat) return "";
  const pred = repCyklusPred(REP.cyklus.stav_ku_dnu, REP.cyklus.id, repMaStat), st = por.statStav || por.stavKuDnu;
  if (por.stat) return '<div class="csub" style="margin:6px 0 0">Štatistiky sa porovnávajú s reportom k <b>' + esc(repDMR(st)) + "</b>" + (por.statDo && por.statDo !== st ? " (jeho dáta do " + esc(repDMR(por.statDo)) + ")" : "") +
    (!REP.plany[por.stat] ? ' — <span style="color:var(--neg)">jeho štatistické dáta sa nenačítali</span>' : "") + "." + (pis ? ' <button class="aabtn" onclick="repStatPorovnanieZrus()">Neporovnávať</button>' : "") + "</div>";
  return '<div class="csub" style="margin:6px 0 0">Štatistiky sa s minulým reportom neporovnávajú.' + (pis && pred ? ' <button class="aabtn" onclick="repStatPorovnaniePrevezmi()">Porovnať s reportom k ' + esc(repDMR(pred.stav_ku_dnu)) + "</button>" : "") + "</div>";
}
function repStatPorovnanieZrus(){ const por = REP.cyklusObsah.porovnanie || {}; delete por.stat; delete por.statDo; delete por.statStav; delete por.statCyklus; repPrekresli(); }
async function repStatPorovnaniePrevezmi(){
  const cid = REP.cyklus.id;
  try { await repObsahyVsetky(cid); } catch (e) { return repChyba(e, "Reporty programu sa nepodarilo načítať"); }
  const pred = repCyklusPred(REP.cyklus.stav_ku_dnu, cid, repMaStat);
  if (!pred) return;
  try {
    REP.pracuje = "Načítavam štatistiky minulého reportu…"; repPrekresli();
    const po = await repObsahCyklu(pred), b = repStatBodReportu(po, pred);
    if (b.stat) await repNacitajVstup(b.stat);
    REP.pracuje = "";
    if (!REP.cyklus || REP.cyklus.id !== cid) return repPrekresli();          // medzitým iný report
    if (!b.stat) { repPrekresli(); return alert("Report k " + repDMR(pred.stav_ku_dnu) + " štatistické dáta nemal — nie je s čím porovnať."); }
    const O = REP.cyklusObsah;
    repStatPorovnanieZapis(O, repPrenesStat(po, pred));
    const bod = (((O.trend || {}).body) || []).find(x => x.stavKuDnu === pred.stav_ku_dnu);
    if (bod) Object.assign(bod, b);                                            // ten istý report je aj bodom trendu
  } catch (e) { return repChyba(e, "Štatistiky minulého reportu sa nepodarilo načítať"); }
  repPrekresli();
}
function repBaselineRiadok(stav){
  const B = (REP.profil || {}).baseline;
  if (!B || !B.plan) return '<div class="csub" style="margin:6px 0 0">Baseline programu nie je nastavená — nastavíte ju v profile programu.</div>';
  const zla = !B.stavKuDnu || B.stavKuDnu >= stav;
  return '<div class="csub" style="margin:6px 0 0">Baseline programu: <b>' + esc(B.popis || "plán") + " k " + esc(repDMR(B.stavKuDnu)) + "</b> (mení sa v profile programu)" +
    (zla ? ' — <span style="color:var(--neg)">nie je staršia než report, sklz sa nepočíta</span>' : !REP.plany[B.plan] ? ' — <span style="color:var(--neg)">plán sa nenačítal</span>' : "") + ".</div>";
}
async function repNastavPorovnanie(druh, id){
  const O = REP.cyklusObsah, por = O.porovnanie = O.porovnanie || {};
  if (!id) { delete por[druh]; if (druh === "plan") { delete por.stavKuDnu; delete por.popis; } return repPrekresli(); }
  const v = REP.vstupy.find(x => x.id === id);
  try { await repNacitajVstup(id); } catch (e) { return repChyba(e, "Vstup na porovnanie sa nepodarilo načítať"); }
  por[druh] = id;
  if (druh === "plan") { por.stavKuDnu = repStavVstupu(v); por.popis = "plán " + (v ? v.nazov_suboru : "") + " k " + repDMR(por.stavKuDnu); delete por.cyklus; }
  repPrekresli();
}
async function repTrendBod(id, zap){
  const O = REP.cyklusObsah, T = O.trend = O.trend || {}, body = T.body = T.body || [];
  const i = body.findIndex(b => b.plan === id);
  if (!zap) { if (i >= 0) body.splice(i, 1); return repPrekresli(); }
  const v = REP.vstupy.find(x => x.id === id);
  try { await repNacitajVstup(id); } catch (e) { return repChyba(e, "Plán pre trend sa nepodarilo načítať"); }
  if (i < 0) body.push({ plan: id, stavKuDnu: repStavVstupu(v), popis: v ? v.nazov_suboru : "" });
  body.sort((a, b) => (a.stavKuDnu < b.stavKuDnu ? -1 : 1));
  repPrekresli();
}

// Financie (§6.8): zložky s farbou, celok súčtom alebo ručne; žiadne predvolené sumy.
function repFinancieHtml(){
  const f = repUsudok().financie;
  if (!f) return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Finančný report</b><div class="csub" style="margin:2px 0 6px">Voliteľná strana s rozpadom rozpočtu (koláčový graf). Sumy zadáte ručne, appka nič nepredvypĺňa.</div>' +
    '<button class="aabtn" onclick="repFinZaloz()">+ Pridať finančný report</button></div>';
  const F = repFinancie(f) || { sucet: 0, celok: Number(f.celkom) || 0, rozdiel: 0, mena: f.mena || "EUR" };
  const riadky = (f.polozky || []).map((p, i) => {
    const farba = (F.polozky && F.polozky[i] ? F.polozky[i].farba : REP_FIN_PALETA[i % REP_FIN_PALETA.length]);
    return '<tr><td><input type="color" value="#' + esc(farba) + '" onchange="repFinPolozka(' + i + ',\'farba\',this.value)" style="width:38px;height:30px;padding:0;border:0"></td>' +
      '<td style="width:60%"><input value="' + esc(p.popis || "") + '" placeholder="napr. Vyčerpané" style="width:100%" onchange="repFinPolozka(' + i + ',\'popis\',this.value)"></td>' +
      '<td><input type="number" step="0.01" value="' + esc(p.suma === "" || p.suma == null ? "" : p.suma) + '" style="width:130px;text-align:right" onchange="repFinPolozka(' + i + ',\'suma\',this.value)"></td>' +
      '<td><button class="aabtn" title="Odstrániť zložku" onclick="repFinOdober(' + i + ')">×</button></td></tr>';
  }).join("");
  const pole = (k, n, ph, typ, w) => '<div class="mfield" style="flex:1;min-width:' + (w || 160) + 'px"><label>' + n + '</label><input' + (typ ? ' type="' + typ + '" step="0.01"' : "") + ' value="' + esc(f[k] == null ? "" : f[k]) + '" placeholder="' + esc(ph) + '" onchange="repFinUprav(\'' + k + '\', this.value)"></div>';
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Finančný report</b><div class="csub" style="margin:2px 0 6px">Celok je súčet zložiek, kým ho nezadáte ručne; keď sa líši od súčtu, strana to ukáže červeno. Finančné sumy nejdú žiadnemu jazykovému modelu.</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' + pole("nadpis", "Nadpis strany", "Prehľad stavu čerpania finančných prostriedkov", "", 260) + pole("popisCelku", "Popis celku", "Celkový rozpočet") +
    pole("celkom", "Celok (prázdne = súčet)", repSuma(F.sucet), "number") + pole("mena", "Mena", "EUR", "", 80) + "</div>" +
    '<table style="width:100%;margin-top:4px"><tr class="csub"><th></th><th style="text-align:left">Zložka</th><th style="text-align:right">Suma</th><th></th></tr>' + riadky + "</table>" +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="aabtn" onclick="repFinPridaj()">+ Zložka</button>' +
    '<span class="csub" style="margin:0">súčet ' + esc(repSuma(F.sucet)) + " · celok " + esc(repSuma(F.celok)) + (F.rozdiel ? ' · <b style="color:var(--neg)">rozdiel ' + esc(repSuma(F.rozdiel)) + "</b>" : "") + "</span>" +
    '<button class="aabtn" onclick="repFinZrus()">Odstrániť finančný report</button></div></div>';
}
function repFinZaloz(){ repUsudok().financie = { nadpis: "", popisCelku: "", celkom: null, mena: "EUR", polozky: [{ popis: "", suma: "" }] }; repPrekresli(); }
function repFinUprav(k, v){
  const f = repUsudok().financie;
  v = String(v == null ? "" : v).trim();
  if (k === "celkom") f.celkom = v === "" ? null : Number(v);
  else f[k] = v;
  repPrekresli();
}
function repFinPolozka(i, k, v){
  const p = repUsudok().financie.polozky[i];
  if (!p) return;
  if (k === "suma") p.suma = String(v).trim() === "" ? "" : Number(v);
  else if (k === "farba") p.farba = String(v).replace("#", "").toUpperCase();
  else p[k] = String(v).trim();
  repPrekresli();
}
function repFinPridaj(){ repUsudok().financie.polozky.push({ popis: "", suma: "" }); repPrekresli(); }
function repFinOdober(i){ repUsudok().financie.polozky.splice(i, 1); repPrekresli(); }
function repFinZrus(){ if (!confirm("Odstrániť finančnú stranu z tohto reportu?")) return; delete repUsudok().financie; repPrekresli(); }

// ═══ 28. Návrh textov modelom (kolo R3b; NAVRH §11, D7, č. 301) ═══
// Modelu ide len AGREGÁT podľa bieleho zoznamu: čísla, termíny, kľúče fáz
// a dimenzií a názvy oblastí a skupín z profilu. Žiadne texty registrov, mená,
// poznámky, naratívy, komentáre ani finančné sumy (D14). Server vstup postaví
// nanovo (repAiVstupServer v edge b2b) — toto je len prvá vrstva.
const REP_AI_KPI = ["aktivne", "kriticke", "vysoke", "eskalovane", "oneskorene"];
function repAiVstup(K){
  // report len zo štatistík: plán nemá — ide stav ku dňu a blok štatistík
  if (K.lenStat) { const st = repStatAiVstup(K); return Object.assign({ stavKuDnu: K.model.stavKuDnu, lenStatistiky: true }, st ? { stat: st } : {}); }
  const m = K.model, fazy = (m.fazy || []).map(f => f.kluc), skup = {};
  for (const s of m.skupiny || []) skup[s.kluc] = s.nazov;
  const v = { stavKuDnu: m.stavKuDnu, cielovyTermin: m.cielovyTermin || null, postupProgramu: m.program.pct,
    metodaPostupu: String(m.program.metoda).indexOf("súhrnná") === 0 ? "suhrn" : "priemer",
    pocty: { oblasti: m.pocty.drahy, dokoncene: m.pocty.hotove, nasadene: m.pocty.nasadene, oneskorene: m.pocty.oneskorene, pomale: m.pocty.pomale, dniDoKonca: m.dniDoKonca },
    fazy,
    oblasti: m.drahy.filter(d => !d.chyba).slice(0, 60).map(d => ({ oblast: d.kratky, skupina: skup[d.skupina] || null, pct: d.pct,
      fazy: Object.fromEntries(fazy.filter(k => d.fazy[k]).map(k => { const r = d.fazy[k]; return [k, { datum: r.datum, stav: r.hotove ? "hotove" : r.oneskorene ? "oneskorene" : "planovane", dniPoTermine: r.dniPoTermine || 0 }]; })) })) };
  if (K.qa) {
    v.kpi = Object.fromEntries(K.qa.kpi.filter(k => REP_AI_KPI.includes(k.kluc) && Number.isFinite(Number(k.hodnota))).map(k => [k.kluc, Number(k.hodnota)]));
    v.rag = K.qa.rag.map(d => ({ dimenzia: d.kluc, navrh: d.navrh ? d.navrh.farba : null, farba: d.farba }));
  }
  if (K.il) v.issue = { aktivne: K.il.aktivne, kriticke: K.il.kriticke, vysoke: K.il.vysoke, eskalovane: K.il.eskalovane, poTermine: K.il.poTermine, bezTerminu: K.il.bezTerminu };
  if (K.ct) v.zavazky = { spolu: K.ct.zavazky.length, sparovane: K.ct.sparovane, vNesulade: K.ct.vNesulade, pocty: Object.assign({}, K.ct.pocty) };
  if (K.dep) v.zavislosti = Object.assign({}, K.dep.kpi);
  if (K.zmeny) {
    const S = K.zmeny.sumar;
    v.zmeny = { od: K.zmeny.pred.stavKuDnu, posunute: S.posunute, uvolnene: S.uvolnene, novoOneskorene: S.novoOneskorene, dokoncene: S.dokoncene, regresie: S.regresie,
      postupPred: S.postupPred, posuny: K.zmeny.posuny.filter(p => p.oblast).slice(0, 15).map(p => ({ oblast: p.oblast, faza: p.faza || null, dni: p.dni, termin: p.teraz })) };
  }
  if (K.zmenyRegistrov) v.zmenyRegistrov = Object.assign({}, K.zmenyRegistrov.sumar);
  if (K.trend) v.trend = { body: K.trend.body.map(b => b.stavKuDnu), riadky: K.trend.riadky.filter(r => r.spolu).slice(0, 15).map(r => ({ oblast: r.kratky, faza: r.faza, spolu: r.spolu })) };
  if (K.an) v.an = repAnAiVstup(K.an);
  const sa = repStatAiVstup(K); if (sa) v.stat = sa;
  return v;
}
// Odpoveď sa neberie naslepo: len známe polia, dĺžky a dimenzie, ktoré report má.
function repAiNavrhZOdpovede(n, K){
  const txt = (x, max) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, max);
  const dim = new Set(((K.qa && K.qa.rag) || []).map(d => d.kluc));
  const rag = {};
  for (const d of (n && Array.isArray(n.rag) ? n.rag : [])) { const k = String(d && d.dimenzia || ""); if (dim.has(k) && !rag[k]) { const t = txt(d.komentar, 300); if (t) rag[k] = t; } }
  return { naratiV: K.lenStat ? repAiRiadky(n && n.naratiV, 1200) : txt(n && n.naratiV, 1200), qaNaratiV: K.qa ? txt(n && n.qaNaratiV, 900) : "", rag, stat: repStatAiZOdpovede(n, K) };
}
const REP_ZDROJ_TXT = { ai: "AI návrh", ai_upraveny: "AI návrh, upravený", rucne: "ručne" };
function repZdrojPoUprave(predtym){ return predtym === "ai" || predtym === "ai_upraveny" ? "ai_upraveny" : "rucne"; }

async function repAiNavrh(){
  const cid = REP.cyklus.id;
  try {
    const K = repKontextCyklu();
    if (K.lenStat && repStatAiPrekazka(K)) return alert("Návrh textov nie je možný: " + repStatAiPrekazka(K) + ".");
    REP.aiNavrh = { cyklus: cid, caka: true }; REP.pracuje = "Model pripravuje návrh textov…"; repPrekresli();
    const d = await b2bEdge("rep_navrh", { cyklus: cid, vstup: repAiVstup(K) });
    if (!REP.cyklus || REP.cyklus.id !== cid) {                       // medzitým iný cyklus — návrh patrí inam
      if (REP.aiNavrh && REP.aiNavrh.cyklus === cid) REP.aiNavrh = null;
      REP.pracuje = ""; return repPrekresli();
    }
    REP.aiNavrh = Object.assign({ cyklus: cid, model: d.model }, repAiNavrhZOdpovede(d.navrh, K));
    REP.pracuje = "";
  } catch (e) { REP.aiNavrh = null; return repChyba(e, "Návrh textov sa nepodaril"); }
  repPrekresli();
}
function repAiPouzi(pole, kluc){
  const N = REP.aiNavrh, u = repUsudok();
  if (!N || N.cyklus !== REP.cyklus.id) return;
  if (pole === "naratiV" && N.naratiV) u.naratiV = { text: N.naratiV, zdroj: "ai" };
  else if (pole === "qaNaratiV" && N.qaNaratiV) u.qaNaratiV = { text: N.qaNaratiV, zdroj: "ai" };
  else if (pole === "rag" && N.rag[kluc]) { u.rag = u.rag || {}; const r = u.rag[kluc] = u.rag[kluc] || {}; r.komentar = N.rag[kluc]; r.zdrojKomentara = "ai"; }
  else if (pole === "stat" && N.stat && N.stat[kluc]) repStatKomentarNastav(kluc, N.stat[kluc], "ai");
  else if (pole === "vsetko") { repAiPouzi("naratiV"); repAiPouzi("qaNaratiV"); for (const k of Object.keys(N.rag)) repAiPouzi("rag", k); for (const k of Object.keys(N.stat || {})) repAiPouzi("stat", k); return; }
  repPrekresli();
}
function repAiNavrhHtml(K){
  const P = REP.profil || {};
  if (!P.aiNavrhy) return '<div class="csub" style="margin:0 2px 10px">✨ Návrh textov modelom je vypnutý — zapína ho profil programu, keď s tým objednávateľ súhlasí.</div>';
  const N = REP.aiNavrh && REP.aiNavrh.cyklus === REP.cyklus.id ? REP.aiNavrh : null;
  const blok = (nazov, text, pole, kluc) => text ? '<div style="padding:6px 0;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>' + esc(nazov) + "</b>" +
    '<button class="aabtn" onclick="repAiPouzi(\'' + pole + "'" + (kluc ? ",'" + esc(kluc) + "'" : "") + ')">Použiť</button></div><div style="margin-top:2px;white-space:pre-line">' + esc(text) + "</div></div>" : "";
  const dim = K.qa ? K.qa.rag : [], reb = K.stat ? K.view.snimky.filter(s => s.typ === "statRebricek" && !s.chyba && s.graf) : [];
  // štatistiky idú modelu len s číselníkom uloženým v profile; report len zo štatistík bez neho nemá čo poslať
  const prek = K.stat ? repStatAiPrekazka(K) : "", nic = !!K.lenStat && !!prek;
  const coIde = K.lenStat ? "Model dostane len čísla snímok štatistík s názvami snímok, položiek, skupín a mier z číselníka v profile programu — nie súbory, položky mimo číselníka ani poznámky"
    : "Model dostane len čísla a termíny reportu s názvami oblastí z profilu — nie texty registrov, mená, poznámky ani financie" + (K.an ? " (z registra projektu len počty požiadaviek, hypotéz, rizík a otvorených bodov; z čerpania súčet človekodní)" : "") +
      (K.stat && !prek ? "; zo štatistík čísla snímok s názvami položiek, skupín a mier z číselníka v profile" : "");
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>✨ Návrh textov</b>' +
    '<button class="aabtn' + (N ? "" : " pri") + '"' + ((N && N.caka) || nic ? " disabled" : "") + ' onclick="repAiNavrh()">' + (N && !N.caka ? "Navrhnúť znova" : "Navrhnúť texty") + "</button></div>" +
    '<div class="csub" style="margin:2px 0 6px">' + coIde + ". Návrh sa prevezme až tlačidlom Použiť; " +
    "prevzatý text je v úsudku označený ako AI návrh.</div>" +
    (K.stat && prek ? '<div class="csub" style="margin:0 0 6px">' + (K.lenStat ? "Návrh textov nie je možný: " : "Komentáre štatistík model nenavrhne: ") + esc(prek) + ".</div>" : "") +
    (N && !N.caka ? blok(K.lenStat ? "Súhrn" : "Exekutívny súhrn", N.naratiV, "naratiV") + blok("Celkový stav (QA)", N.qaNaratiV, "qaNaratiV") +
      dim.map(d => blok("RAG — " + d.nazov, N.rag[d.kluc], "rag", d.kluc)).join("") +
      reb.map(x => blok("Štatistiky — " + x.nazov, (N.stat || {})[x.statKluc], "stat", x.statKluc)).join("") +
      '<div style="margin-top:6px"><button class="aabtn" onclick="repAiPouzi(\'vsetko\')">Použiť všetko</button></div>' : "") + "</div>";
}

// Log exportov (§12.3): zapisuje server (b2b_rep_export_log) — kto, ktorý
// cyklus a verzia, aký výstup a jeho sha256. Neúspech log export nezastaví.
async function repLogExport(druh, blob){
  try {
    const sha = await b2bSha256(new Uint8Array(await blob.arrayBuffer()));
    const { error } = await sb.rpc("b2b_rep_export_log", { p_cyklus: REP.cyklus.id, p_cislo: REP.verziaSnimka ? (REP.verziaCislo || null) : null, p_druh: druh, p_sha256: sha });
    if (error) throw error;
  } catch (e) { console.error("Reporting: export sa nezapísal do logu projektu", e); }
}

// ═══ 29. Kolo R4: detail oblastí, anotácie, číselník oblastí, výstupy ═══
// ── Detail oblastí (§9.2): strana za skupinu — oblasť a jej balíky ─
function repFazaBunka(r){ return !r ? "—" : r.hotove ? "✓ " + repDM(r.datum) : repDM(r.datum) + (r.oneskorene ? " !" : r.kriticka ? " ◆" : ""); }
function repFazaFarba(r){ return r && r.oneskorene ? "red" : r && r.hotove ? "green" : r && r.kriticka ? "amber" : null; }
function repTabDetail(drahy, fazy, poznamka){
  const n = fazy.length, wF = n ? Math.min(0.11, 0.4 / n) : 0, wP = 1 - 0.3 - 0.07 - wF * n;
  const riadky = [];
  for (const d of drahy) {
    riadky.push({ tucne: true, b: [d.kratky, d.pct + " %"].concat(fazy.map(f => repFazaBunka(d.fazy[f.kluc]))).concat([poznamka(d)]),
      farby: Object.assign({ 1: d.pct >= 70 ? "green" : d.pct >= 40 ? "blue" : "amber" }, Object.fromEntries(fazy.map((f, i) => [2 + i, repFazaFarba(d.fazy[f.kluc])]))) });
    for (const b of d.balicky) riadky.push({ b: ["   " + repKratky(b.nazov), b.pct + " %"].concat(fazy.map(f => repFazaBunka(b.fazy[f.kluc]))).concat([""]),
      farby: Object.fromEntries(fazy.map((f, i) => [2 + i, repFazaFarba(b.fazy[f.kluc])])) });
  }
  return { stlpce: [{ n: "Oblasť / balík", w: 0.3 }, { n: "%", w: 0.07 }].concat(fazy.map(f => ({ n: f.kluc, w: wF }))).concat([{ n: "Poznámka", w: wP }]),
    riadky, prazdne: "Skupina nemá oblasť so zobrazením v reporte." };
}
// Strana za skupinu profilu; oblasti bez skupiny spolu na konci. Tvar volí výber
// cyklu (vy.detailTvar): tabuľka s balíkmi, alebo karty oblastí.
function repDetailSnimky(p, drahy, drahaView, vybrane, tvar){
  const fazy = p.fazy || [], zname = new Set((p.skupiny || []).map(s => s.kluc));
  const skupiny = (p.skupiny || []).concat(drahy.some(d => !zname.has(d.skupina)) ? [{ kluc: "_", nazov: (p.skupiny || []).length ? "Ostatné oblasti" : "Oblasti programu", ostatne: true }] : []);
  return skupiny.map(s => ({ s, ds: drahy.filter(d => (s.ostatne ? !zname.has(d.skupina) : d.skupina === s.kluc)) })).filter(x => x.ds.length).map(({ s, ds }) => {
    const sn = { kluc: "detail:" + s.kluc, typ: tvar === "karty" ? "detailKarty" : "tabulka", nazov: "Detail: " + s.nazov, zahrnuta: vybrane("detail:" + s.kluc), kicker: "Detail oblastí", nadpis: s.nazov,
      sumar: [{ popis: "Oblastí", hodnota: String(ds.length), akcent: "textSec" }, { popis: "Priemerný postup", hodnota: Math.round(ds.reduce((a, d) => a + d.pct, 0) / ds.length) + " %", akcent: "blue" },
        { popis: "S oneskoreným míľnikom", hodnota: String(ds.filter(d => d.oneskorena).length), akcent: ds.some(d => d.oneskorena) ? "red" : "green" }] };
    if (tvar === "karty") return Object.assign(sn, { fazy: fazy.map(f => ({ kluc: f.kluc, legenda: f.legenda || f.kluc })), drahy: ds.map(drahaView) });
    return Object.assign(sn, { tabulka: repTabDetail(ds, fazy, d => drahaView(d).poznamka.text) });
  });
}
// Karty: 3 × 2 na stranu — názov, postup, míľniky fáz a poznámka oblasti.
REP_LAYOUTY.detailKarty = function(s, view, T){
  const strany = [], kol = 3, med = 0.2, naStranu = 6, w = (REP_CW - (kol - 1) * med) / kol;
  for (let od = 0, n = 0; (od < s.drahy.length || n === 0) && n < 8; od += naStranu, n++) {
    const A = repPrvky(T);
    let y0 = repHlavicka(A, T, s.kicker + (n ? " — pokračovanie" : ""), s.nadpis, "Stav " + repDMR(view.stavKuDnu));
    if (n === 0 && s.sumar) { repDlazdice(A, T, s.sumar, y0, 0.7, view.farby); y0 += 0.9; }
    const h = Math.min(2.7, (7.2 - y0 - med) / 2);
    s.drahy.slice(od, od + naStranu).forEach((d, i) => {
      const x = REP_L + (i % kol) * (w + med), y = y0 + Math.floor(i / kol) * (h + med);
      const ak = d.oneskorena ? T.red : repFarbaStavu(d.pct, view.farby, T);
      A.rect(x, y, w, h, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
      A.rect(x, y, 0.06, h, { fill: ak });
      A.text(x + 0.17, y + 0.08, w - 1.1, 0.28, repSkrat(d.kratky, w - 1.1, 12, true, T.font), { pt: 12, bold: true });
      A.text(x + w - 0.95, y + 0.08, 0.8, 0.28, d.pct + " %", { pt: 13, bold: true, color: ak, align: "r" });
      A.rect(x + 0.17, y + 0.42, w - 0.34, 0.06, { fill: T.border });
      A.rect(x + 0.17, y + 0.42, Math.max(0.01, (w - 0.34) * Math.min(100, d.pct) / 100), 0.06, { fill: ak });
      const rh = Math.min(0.24, (h - 1.05) / Math.max(1, d.fazy.length));
      d.fazy.forEach((f, j) => {
        const yy = y + 0.58 + j * rh, leg = (s.fazy.find(q => q.kluc === f.kluc) || {}).legenda || f.kluc;
        repZnacka(A, T, f, x + 0.27, yy + rh / 2, Math.min(0.13, rh * 0.6));
        A.text(x + 0.42, yy, w - 1.6, rh, repSkrat(leg, w - 1.6, 9, false, T.font), { pt: 9, color: T.textSec });
        A.text(x + w - 1.15, yy, 1.0, rh, f.datum ? repDMR(f.datum) : "—", { pt: 9, bold: !!(f.oneskorene || f.hotove), color: f.oneskorene ? T.red : f.hotove ? T.green : T.text, align: "r" });
      });
      const poz = repZalom(d.poznamka && d.poznamka.text, w - 0.34, 9, false, T.font, 2);
      if (poz.length) A.text(x + 0.17, y + h - 0.44, w - 0.34, 0.38, poz, { pt: 9, italic: true, color: T.textSec, valign: "t" });
    });
    strany.push({ prvky: A.prvky, nadpis: s.nazov + (n ? " (" + (n + 1) + ")" : "") });
  }
  return strany;
};

// ── Anotácie (§4.2, §6.6): žijú v programe, prežijú ďalší import ─────
// anotacie_issue: { polozky: { kluc: { nezapocitat: { dovod }, kto, kedy } } }
// anotacie_ct:    { polozky: { kluc: { uid?, stav?, dovod?, kto, kedy } } }
const REP_REGISTRE_PROGRAMU = ["anotacie_issue", "anotacie_ct", "ciselnik_oblasti"];
function repAnotPolozky(druh){ const r = REP.registre && REP.registre[druh]; return (r && r.obsah && r.obsah.polozky) || {}; }
function repIssueSAnotaciami(riadky, anot){
  if (!riadky) return riadky;
  return riadky.map(z => (anot[z.kluc] ? Object.assign({}, z, { anotacia: anot[z.kluc] }) : z));
}
function repOsireleAnotacie(anotIssue, issue, anotCt, ct){
  const ki = new Set((issue || []).map(z => z.kluc)), kc = new Set((ct || []).map(z => z.kluc));
  return Object.keys(anotIssue || {}).filter(k => issue && !ki.has(k)).map(k => ({ druh: "anotacie_issue", kluc: k, register: "Issue Log" }))
    .concat(Object.keys(anotCt || {}).filter(k => ct && !kc.has(k)).map(k => ({ druh: "anotacie_ct", kluc: k, register: "Commitment Tracker" })));
}

// ── Číselník oblastí (§4.4): zápis oblasti v registri → oblasť profilu ─
// Automaticky podľa krátkeho a plného názvu a aliasov; zvyšok ručne
// (ciselnik_oblasti: { mapa: { normalizovaný zápis: kľúč oblasti | "*" | "-" } }).
function repOblastiAuto(P){
  const m = new Map();
  for (const o of P.oblasti || []) for (const t of [o.kratky, o.nazov].concat(o.aliasy || [])) if (t) m.set(repNorm(t), o.kluc);
  return m;
}
function repOblastZapisu(text, auto, mapa){
  const n = repNorm(text);
  if (!n) return null;
  if (mapa && mapa[n]) return mapa[n];
  return auto.get(n) || null;
}
// Funkcia pre QA: kľúče oblastí profilu, ku ktorým patrí problém z Issue Logu.
function repOblastIssueFn(P, mapa){
  const auto = repOblastiAuto(P);
  return z => (z.oblast || []).map(t => repOblastZapisu(t, auto, mapa)).filter(k => k && k !== "-" && k !== "*");
}
// Text pre výstup: krátky názov oblasti, „celý program“, alebo „? zápis“, keď
// zápis v číselníku nie je; „neprideľovať“ sa vynechá.
function repOblastIssuePopis(P, mapa){
  const auto = repOblastiAuto(P), meno = k => ((P.oblasti || []).find(o => o.kluc === k) || {}).kratky || k;
  return z => (z.oblast || []).map(t => { const k = repOblastZapisu(t, auto, mapa); return k === "-" ? null : k === "*" ? "celý program" : k ? meno(k) : "? " + t; }).filter(Boolean).join(", ");
}
function repNezname(P, mapa, riadkyIssue, riadkyDep){
  const auto = repOblastiAuto(P), poc = new Map();
  for (const z of (riadkyIssue || []).concat(riadkyDep || [])) for (const t of z.oblast || []) {
    if (repOblastZapisu(t, auto, mapa)) continue;
    const n = repNorm(t); if (!poc.has(n)) poc.set(n, { text: t, pocet: 0 }); poc.get(n).pocet++;
  }
  return [...poc.values()].sort((a, b) => b.pocet - a.pocet || a.text.localeCompare(b.text));
}

// ── UI: uloženie registra programu (anotácie, číselník) — zámok verzie ─
async function repNacitajRegisterDruh(druh){
  const r = await b2bEdge("rep_register_nacitaj", { program: REP.program.id, druh });
  REP.registre[druh] = { verzia: r.verzia || 0, obsah: r.obsah || (druh === "ciselnik_oblasti" ? { schema: 1, mapa: {} } : { schema: 1, polozky: {} }), zmenene: false };
}
// Zmena sa skladá nad kópiou a do REP.registre ide až po uložení — zlyhané
// uloženie nenechá v náhľade anotáciu, ktorá na serveri nie je.
async function repUlozRegisterDruh(druh, obsah){
  const R = REP.registre[druh];
  try {
    REP.pracuje = "Ukladám…"; repPrekresli();
    const d = await b2bEdge("rep_register_uloz", { program: REP.program.id, druh, verzia: R.verzia, obsah });
    R.verzia = d.verzia; R.obsah = obsah; REP.pracuje = "";
  } catch (e) {
    if (e.stav === 409) { REP.pracuje = ""; alert("Medzitým to uložil niekto iný. Načítam aktuálny stav — úpravu zopakujte."); try { await repNacitajRegisterDruh(druh); } catch (e2) { return repChyba(e2, "Načítanie zlyhalo"); } return repPrekresli(); }
    return repChyba(e, "Uloženie sa nepodarilo");
  }
  repPrekresli();
}
function repAnotZmen(druh, kluc, fn){
  const obsah = JSON.parse(JSON.stringify(REP.registre[druh].obsah));
  const p = obsah.polozky = obsah.polozky || {};
  const a = Object.assign({}, p[kluc] || {});
  fn(a);
  const ostava = Object.keys(a).filter(k => !["kto", "kedy"].includes(k));
  if (ostava.length) p[kluc] = Object.assign(a, { kto: repMojeId(), kedy: repDnes() }); else delete p[kluc];
  return repUlozRegisterDruh(druh, obsah);
}
function repIssueNezapocitat(kluc, zap){
  let dovod = "";
  if (zap) { dovod = String(prompt("Dôvod, prečo sa problém nezapočíta do KPI (ostane pri ňom):", "") || "").trim(); if (!dovod) return repPrekresli(); }
  return repAnotZmen("anotacie_issue", kluc, a => { if (zap) a.nezapocitat = { dovod }; else delete a.nezapocitat; });
}
function repCtUid(kluc, v){
  v = String(v || "").trim();
  if (v && !(Number.isInteger(+v) && REP.plany[REP.cyklusObsah.vstupy.plan].ulohy.some(u => u.uid === +v))) { alert("UID " + v + " v pláne reportu nie je."); return repPrekresli(); }
  return repAnotZmen("anotacie_ct", kluc, a => { if (v) a.uid = +v; else delete a.uid; });
}
function repCtPrepis(kluc, stav){
  let dovod = "";
  if (stav) { dovod = String(prompt("Dôvod ručného prepisu stavu záväzku (ukáže sa vo výstupe):", "") || "").trim(); if (!dovod) return repPrekresli(); }
  return repAnotZmen("anotacie_ct", kluc, a => { if (stav) { a.stav = stav; a.dovod = dovod; } else { delete a.stav; delete a.dovod; } });
}
function repOsirelaZmaz(druh, kluc){ return repAnotZmen(druh, kluc, a => { for (const k of Object.keys(a)) delete a[k]; }); }
function repCiselnikNastav(n, v){
  const obsah = JSON.parse(JSON.stringify(REP.registre.ciselnik_oblasti.obsah)), m = obsah.mapa = obsah.mapa || {};
  if (v) m[n] = v; else delete m[n];
  return repUlozRegisterDruh("ciselnik_oblasti", obsah);
}

// Karty kroku Kontrola dát (R4): ručné úpravy záväzkov, oblasti v registroch, osirelé anotácie.
function repKontrolaR4Html(K){
  const pis = REP.cyklus.stav === "koncept" && !REP.verziaSnimka && repMozemPisat(), dis = pis ? "" : " disabled";
  let h = "";
  if (K.ct) {
    const anot = repAnotPolozky("anotacie_ct");
    const kand = K.ct.zavazky.filter(z => ["CHYBA_V_PLANE", "PLAN_NESKOR", "DATUM_NESULAD", "PO_TERMINE"].includes(z.hlavny) || anot[z.kluc]);
    const opt = v => '<option value="">— vypočítaný —</option>' + REP_CT_PORADIE.map(k => '<option value="' + k + '"' + (v === k ? " selected" : "") + ">" + esc(REP_CT_POPIS[k]) + "</option>").join("");
    h += '<details class="card" style="padding:10px 14px;margin-bottom:10px"' + (kand.some(z => anot[z.kluc]) ? " open" : "") + '><summary style="cursor:pointer"><b>Záväzky — ručné párovanie a prepis stavu</b> <span class="csub" style="margin:0">' + kand.length + " na posúdenie</span></summary>" +
      '<div class="csub" style="margin:4px 0 6px">Záväzok sa páruje s úlohou plánu cez kód; keď kód v pláne chýba alebo je zlý, zadajte UID úlohy. Prepis stavu potrebuje dôvod a vo výstupe je označený „(ručne)“. Platí pre ďalšie reporty aj importy.</div>' +
      '<div data-scroll style="max-height:360px;overflow:auto"><table style="width:100%;border-collapse:collapse"><tr class="csub"><th style="text-align:left">ID</th><th style="text-align:left">Dodávka</th><th style="text-align:left">Vypočítané</th><th>UID úlohy</th><th style="text-align:left">Prepis stavu</th></tr>' +
      kand.map(z => { const a = anot[z.kluc] || {};
        return '<tr style="border-top:1px solid var(--line)"><td style="white-space:nowrap;padding-right:8px;vertical-align:top">' + esc(z.id) + '</td><td>' + esc(z.dodavka || "") + '<div class="csub" style="margin:0">' + esc(z.uloha ? z.uloha.nazov : "úloha v pláne nie je") + "</div></td>" +
          "<td>" + esc(REP_CT_POPIS[z.priznaky.find(p => p !== "V_SULADE") || z.priznaky[0]] || "") + "</td>" +
          '<td style="text-align:center"><input style="width:80px" value="' + esc(a.uid == null ? "" : a.uid) + '" placeholder="' + esc(z.uloha && !a.uid ? z.uloha.uid : "") + '" onchange="repCtUid(\'' + esc(z.kluc) + "', this.value)\"" + dis + "></td>" +
          '<td><select onchange="repCtPrepis(\'' + esc(z.kluc) + "', this.value)\"" + dis + ">" + opt(a.stav) + "</select>" + (a.dovod ? '<div class="csub" style="margin:0">' + esc(a.dovod) + "</div>" : "") + "</td></tr>"; }).join("") +
      "</table></div></details>";
  }
  const cis = REP.registre.ciselnik_oblasti, mapa = (cis && cis.obsah && cis.obsah.mapa) || {};
  const V = REP.cyklusObsah.vstupy || {}, reg = d => (V[d] && REP.plany[V[d]] ? REP.plany[V[d]].riadky : null);
  if (reg("issue") || reg("dep")) {
    const nez = repNezname(REP.profil, mapa, reg("issue"), reg("dep"));
    const rucne = Object.keys(mapa);
    const opt = v => '<option value="">— nepriradené —</option><option value="*"' + (v === "*" ? " selected" : "") + '>celý program</option><option value="-"' + (v === "-" ? " selected" : "") + ">neprideľovať</option>" +
      (REP.profil.oblasti || []).map(o => '<option value="' + esc(o.kluc) + '"' + (v === o.kluc ? " selected" : "") + ">" + esc(o.kratky || o.nazov) + "</option>").join("");
    h += '<details class="card" style="padding:10px 14px;margin-bottom:10px"' + (nez.length ? " open" : "") + '><summary style="cursor:pointer"><b>Oblasti v registroch</b> <span class="csub" style="margin:0">' +
      (nez.length ? nez.length + " neznámych zápisov" : "všetky zápisy priradené") + "</span></summary>" +
      '<div class="csub" style="margin:4px 0 6px">Zápis oblasti v Issue Logu a Dependency Logu sa priradí k oblasti profilu podľa názvu; neznámy zápis priraďte raz — pravidlo platí pre program. Podľa toho QA report počíta problémy po oblastiach.</div>' +
      nez.concat(rucne.filter(n => !nez.some(x => repNorm(x.text) === n)).map(n => ({ text: n, pocet: null, rucne: true }))).map(x =>
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:3px 0;border-top:1px solid var(--line)"><span>' + esc(x.text) + (x.pocet ? ' <span class="csub" style="margin:0">' + x.pocet + "×</span>" : "") + "</span>" +
        '<select onchange="repCiselnikNastav(\'' + esc(repNorm(x.text)) + "', this.value)\"" + dis + ">" + opt(mapa[repNorm(x.text)]) + "</select></div>").join("") + "</details>";
  }
  const osi = repOsireleAnotacie(repAnotPolozky("anotacie_issue"), reg("issue"), repAnotPolozky("anotacie_ct"), reg("ct"));
  if (osi.length) h += '<div class="card" style="padding:10px 14px;margin-bottom:10px;border-color:var(--warn,#b7791f)"><b>Osirelé anotácie</b> <span class="csub" style="margin:0">' + osi.length + "</span>" +
    '<div class="csub" style="margin:2px 0 6px">Záznam s týmto kľúčom v aktuálnom importe nie je (premenované alebo zmazané ID). Anotácia sa neuplatní, kým sa ID nevráti.</div>' +
    osi.map(o => '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:3px 0;border-top:1px solid var(--line)"><span>' + esc(o.register) + " · " + esc(o.kluc) + "</span>" +
      (pis ? '<button class="aabtn" onclick="repOsirelaZmaz(\'' + o.druh + "','" + esc(o.kluc) + "')\">Odstrániť</button>" : "") + "</div>").join("") + "</div>";
  return h;
}

// ── Výstupy projektu (§9.7): uzavretý cyklus → šifrované výstupy s väzbou na verziu ─
const REP_VYSTUP_NAZVY = { roadmapa: "Roadmapa", qa: "QA report", statistiky: "Štatistiky", pdf: "Report (PDF)", xlsx: "Dáta reportu (XLSX)", html: "HTML report" };
function repVystupyProjektuHtml(K){
  if (!REP.verziaSnimka) return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Výstupy projektu</b><div class="csub" style="margin:2px 0 0">Súbory reportu sa dajú uložiť do Výstupov projektu (šifrovane, s väzbou na verziu reportu) po uzavretí reportu.</div></div>';
  if (!repMozemPisat()) return "";
  const V = REP.vystupyVyber = REP.vystupyVyber || { roadmapa: true, qa: true, pdf: true, xlsx: false, html: false };
  const qa = repLayout(K.view, K.tema, null, { balik: "qa" }).strany.length > 0, uz = repVystupyVerzie();
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Uložiť do Výstupov projektu</b><div class="csub" style="margin:2px 0 6px">Vybrané súbory sa uložia ako výstupy projektu (šifrovane, s väzbou na verziu ' + esc(REP.verziaCislo || "") + ' tohto reportu) — uvidí ich celý tím v Pracovnom výkaze v záložke Výstupy.</div>' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:6px">' + Object.keys(REP_VYSTUP_NAZVY).filter(d => (d !== "qa" || qa) && (d !== "statistiky" || (!K.lenStat && repStatStrany(K).strany.length))).map(d =>
      '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox"' + (V[d] ? " checked" : "") + ' onchange="REP.vystupyVyber.' + d + '=this.checked"> ' + esc(repVystupNazov(d, K)) + "</label>").join("") + "</div>" +
    (uz.length ? '<div class="csub" style="margin:0 0 6px">K tejto verzii už sú vo Výstupoch: ' + esc(uz.map(v => v.cislo + " " + v.nazov).join(" · ")) + "</div>" : "") +
    (repVystupD() ? b2bVystupTypHtml("repVystupTyp", REP.vystupyTyp || "", repVystupD()) : "") +
    '<button class="aabtn" onclick="repUlozDoVystupov()">Uložiť do Výstupov</button></div>';
}
// Typ výstupu zo zmluvy je povinný aj tu (č. 326) — pravidlo appky b2bVystupTypChyba.
// Typy sú v zmluve projektu výkazu (B2B.d), keď je načítaný pre ten istý projekt.
function repVystupD(){
  return typeof B2B !== "undefined" && B2B.d && B2B.d.pid === REP.pid && B2B.d.projekt ? (B2B.d.projekt.data || {}) : null;
}
// Výstupy projektu, ktoré už nesú väzbu na otvorenú verziu cyklu (zoznam B2B).
function repVystupyVerzie(){
  const d = typeof B2B !== "undefined" && B2B.d;
  return REP.verziaId && d ? (d.vystupy || []).filter(v => !v.zmazane && v.rep_cyklus_verzia === REP.verziaId) : [];
}
// Poradie: založiť výstup → nahrať šifrovaný súbor → priradiť k verzii cyklu.
// Pád uprostred povie, ktorý výstup je založený a čo mu chýba.
async function repUlozDoVystupov(){
  const os = b2bMojaOsoba();
  if (!REP.verziaSnimka || !REP.verziaId) return;
  if (!os) return alert("Vo Výstupoch projektu ukladá len aktívny člen projektu.");
  const K = repKontextCyklu(), V = REP.vystupyVyber || {}, qa = repLayout(K.view, K.tema, null, { balik: "qa" }).strany.length > 0;
  const druhy = Object.keys(REP_VYSTUP_NAZVY).filter(d => V[d] && (d !== "qa" || qa) && (d !== "statistiky" || (!K.lenStat && repStatStrany(K).strany.length)));
  if (!druhy.length) return alert("Vyberte aspoň jeden súbor.");
  const D = repVystupD(), typEl = document.getElementById("repVystupTyp");
  const typ = (typEl ? String(typEl.value || "") : String(REP.vystupyTyp || "")) || null;
  if (D) { const ch = b2bVystupTypChyba(typ, D); if (ch) return alert(ch); }
  REP.vystupyTyp = typ;
  const uz = repVystupyVerzie();
  if (uz.length && !confirm("K tejto verzii reportu už sú vo Výstupoch " + uz.map(v => v.cislo).join(", ") + ". Uložiť ďalšie?")) return;
  const ulozene = [];
  let rozpracovany = null;
  try {
    for (const d of druhy) {
      REP.pracuje = "Ukladám do Výstupov: " + repVystupNazov(d, K) + "…"; repPrekresli();
      const s = await repSubor(d, K);
      if (s.blob.size > 25 * 1024 * 1024) throw new Error(s.nazov + " má viac než 25 MB");
      const nazov = repVystupNazov(d, K) + " " + (REP.program.kod || REP.program.nazov || "") + " k " + repDMR(REP.cyklus.stav_ku_dnu);
      const r = await sb.rpc("b2b_vystup_zaloz", { p_projekt: REP.pid, p_typ: typ, p_nazov: nazov, p_datum: REP.cyklus.stav_ku_dnu, p_autori: [os.id] });
      if (r.error) throw r.error;
      const v = r.data || {};
      rozpracovany = v.cislo;
      await b2bEdgeSubor({ akcia: "vystup_nahraj", vystup: v.id, nazov: s.nazov }, s.blob);
      const p = await sb.rpc("b2b_rep_vystup_prirad", { p_vystup: v.id, p_cyklus_verzia: REP.verziaId });
      if (p.error) throw p.error;
      rozpracovany = null;
      ulozene.push(v.cislo);
      if (typeof B2B !== "undefined" && B2B.d) B2B.d.vystupy = (B2B.d.vystupy || []).concat([{ id: v.id, projekt_id: REP.pid, cislo: v.cislo, nazov, datum: REP.cyklus.stav_ku_dnu, typ,
        autori: [os.id], zmazane: null, rep_cyklus_verzia: REP.verziaId }]);
    }
    REP.pracuje = "";
    alert("Uložené do Výstupov projektu: " + ulozene.join(", ") + ".");
  } catch (e) {
    const pred = (ulozene.length ? "Uložené: " + ulozene.join(", ") + ". " : "") + (rozpracovany ? "Výstup " + rozpracovany + " je založený, ale nie je dokončený (súbor alebo väzba na verziu) — skontrolujte ho v Pracovnom výkaze v záložke Výstupy. " : "");
    return repChyba(e, pred + "Uloženie do Výstupov sa nepodarilo");
  }
  repPrekresli();
}

// ═══ 30. Kolo R5: sviatky v pláne, vývoj RAG, baseline programu (NAVRH §17) ═══
// ── Míľnik na deň pracovného pokoja ─────────────────────────────
// Pravidlo dní pokoja je JEDNO — appka (isSviatok nad sadzby.js, aj Veľká noc
// a zmeny zákona); reporting si vlastný zoznam sviatkov nedrží. Bez appky
// (napr. test samotného modelu) sa kontrola nerobí.
function repJeSviatokFn(){
  return typeof isSviatok === "function" ? iso => isSviatok(new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))) : null;
}

// ── Vývoj hodnotenia RAG po dimenziách ──────────────────────────
// Bod = výsledné farby UZAVRETÉHO cyklu (úsudok QA, inak návrh z dát).
// Uzavretie ho zapíše do obsahu cyklu (ragVysledok), nový cyklus z neho
// a z histórie predošlého zloží ragHistoria (najviac 7 bodov).
const REP_RAG_PORADIE = { zelena: 0, oranzova: 1, cervena: 2 };
function repRagBod(stavKuDnu, rag){
  const farby = {};
  for (const d of rag || []) if (d.farba && REP_RAG_PORADIE[d.farba] != null) farby[d.kluc] = d.farba;
  return Object.keys(farby).length ? { stavKuDnu, farby } : null;
}
function repPrenesRag(po, bod){
  const m = new Map();
  for (const b of (po.ragHistoria || []).concat(bod ? [bod] : [])) if (b && b.stavKuDnu && b.farby) m.set(b.stavKuDnu, b);
  return [...m.values()].sort((a, b) => (a.stavKuDnu < b.stavKuDnu ? -1 : a.stavKuDnu > b.stavKuDnu ? 1 : 0)).slice(-7);
}
function repRagTrend(historia, rag, stav){
  const body = (historia || []).filter(b => b && b.stavKuDnu && b.farby && b.stavKuDnu < stav)
    .sort((a, b) => (a.stavKuDnu < b.stavKuDnu ? -1 : 1)).slice(-7);
  if (!body.length || !rag || !rag.length) return null;
  const riadky = rag.map(d => {
    const seria = body.map(b => b.farby[d.kluc] || null);
    const pred = seria.filter(Boolean).pop() || null, teraz = d.farba || null;
    return { kluc: d.kluc, nazov: d.nazov, seria, teraz, pred, zmena: pred && teraz ? REP_RAG_PORADIE[teraz] - REP_RAG_PORADIE[pred] : null };
  });
  return { body: body.map(b => b.stavKuDnu), riadky, zhorsene: riadky.filter(r => r.zmena > 0).length, zlepsene: riadky.filter(r => r.zmena < 0).length };
}
function repRagFarbaTab(f){ return f === "zelena" ? "green" : f === "oranzova" ? "amber" : f === "cervena" ? "red" : null; }
function repTabRagTrend(T){
  const n = T.body.length, wB = Math.min(0.12, 0.5 / (n + 1)), rok = T.body[n - 1].slice(0, 4);
  return { stlpce: [{ n: "Dimenzia", w: 0.22 }].concat(T.body.map(s => ({ n: repDM(s) + (s.slice(0, 4) !== rok ? s.slice(2, 4) : ""), w: wB })))
      .concat([{ n: "Teraz", w: wB }, { n: "Oproti minulému", w: 1 - 0.22 - wB * (n + 1) }]),
    riadky: T.riadky.map(r => ({ b: [r.nazov].concat(r.seria.map(f => (f ? REP_RAG[f] : "—"))).concat([r.teraz ? REP_RAG[r.teraz] : "—",
      r.zmena == null ? "" : r.zmena > 0 ? "zhoršenie" : r.zmena < 0 ? "zlepšenie" : "bez zmeny"]),
      farby: Object.assign(Object.fromEntries(r.seria.map((f, i) => [1 + i, repRagFarbaTab(f)])), { [1 + n]: repRagFarbaTab(r.teraz), [2 + n]: r.zmena > 0 ? "red" : r.zmena < 0 ? "green" : null }) })) };
}
function repRagTrendSnimka(T, vybrane){
  return { kluc: "qa-rag-trend", typ: "qaTabulka", nazov: "QA: vývoj hodnotenia RAG", zahrnuta: vybrane("qa-rag-trend"), kicker: "Dohľad kvality", nadpis: "Vývoj hodnotenia RAG",
    sumar: [{ popis: "Cyklov v porovnaní", hodnota: String(T.body.length + 1), akcent: "textSec" }, { popis: "Zhoršené dimenzie", hodnota: String(T.zhorsene), akcent: T.zhorsene ? "red" : "green" },
      { popis: "Zlepšené dimenzie", hodnota: String(T.zlepsene), akcent: T.zlepsene ? "green" : "textSec" }],
    tabulka: repTabRagTrend(T) };
}
// Bod z uzavretej snímky predošlého cyklu — pre cykly uzavreté pred R5, ktoré
// ragVysledok v obsahu nemajú. Chyba bod vynechá, cyklus sa založí aj tak.
async function repRagBodZoSnimky(pred){
  try {
    const { data, error } = await sb.from("b2b_rep_cykly_verzie").select("cislo").eq("cyklus_id", pred.id).order("cislo", { ascending: false }).limit(1);
    if (error) throw error;
    if (!data || !data[0]) return null;
    const S = (await b2bEdge("rep_cyklus_verzia_nacitaj", { cyklus: pred.id, cislo: data[0].cislo })).obsah;
    return S && S.qa ? repRagBod(pred.stav_ku_dnu, S.qa.rag) : null;
  } catch (e) { console.error("Reporting: RAG predošlého cyklu sa nenačítal", e); return null; }
}

// ── Baseline programu: plán z vybraného importu ako pevný bod ───
// Trend míľnikov s dvoma bodmi — baseline a tento cyklus (§17, plán bez
// MS Project baseline). Baseline je v profile (platí pre program), snímka
// plánu sa ráta k jej vlastnému stavu ku dňu.
function repBaseline(B, mB, model, stav, profil){
  if (!B || !mB || !B.stavKuDnu || B.stavKuDnu >= stav) return null;
  const T = repTrend([{ stavKuDnu: B.stavKuDnu, popis: "baseline", model: mB }, { stavKuDnu: stav, popis: "tento cyklus", model }], profil);
  return T ? Object.assign(T, { baseline: { stavKuDnu: B.stavKuDnu, popis: B.popis || "" } }) : null;
}
function repTabBaseline(Bl){
  const rows = Bl.riadky.filter(r => r.spolu !== 0).sort((a, b) => b.spolu - a.spolu || a.kratky.localeCompare(b.kratky) || a.faza.localeCompare(b.faza));
  return { stlpce: [{ n: "Oblasť", w: 0.18 }, { n: "Fáza", w: 0.1 }, { n: "Baseline", w: 0.14 }, { n: "Teraz", w: 0.14 }, { n: "Sklz", w: 0.12 }, { n: "Stav", w: 0.32 }],
    riadky: rows.map(r => ({ b: [r.kratky, r.faza, repDMR(r.seria[0]), repDMR(r.seria[r.seria.length - 1]), (r.spolu > 0 ? "+" : "") + r.spolu + " d",
      r.hotove ? "hotové" : r.oneskorene ? "po termíne" : r.spolu > 0 ? "neskôr než baseline" : "skôr než baseline"],
      farby: { 4: r.spolu > 0 ? "red" : "green", 5: r.oneskorene ? "red" : r.hotove ? "green" : null } })),
    prazdne: "Všetky fázové míľniky sú v termíne baseline." };
}
function repBaselineSnimka(Bl, vybrane){
  const sk = Bl.riadky.filter(r => r.spolu > 0), max = sk.reduce((m, r) => Math.max(m, r.spolu), 0);
  return { kluc: "baseline", typ: "tabulka", nazov: "Sklz proti baseline", zahrnuta: vybrane("baseline"), kicker: "Baseline programu", nadpis: "Sklz proti baseline k " + repDMR(Bl.baseline.stavKuDnu),
    sumar: [{ popis: "Míľniky so sklzom", hodnota: String(sk.length), akcent: sk.length ? "red" : "green" }, { popis: "Najväčší sklz", hodnota: max ? "+" + max + " d" : "—", akcent: max ? "red" : "green" },
      { popis: "Skôr než baseline", hodnota: String(Bl.riadky.filter(r => r.spolu < 0).length), akcent: "green" },
      { popis: "V termíne baseline", hodnota: String(Bl.riadky.filter(r => r.spolu === 0).length), akcent: "textSec" }],
    tabulka: repTabBaseline(Bl) };
}
// Výber v profile: snímka plánu sa načíta hneď, aby náhľad po uložení profilu sedel.
async function repBaselineNastav(id){
  const P = REP.profilNavrh;
  if (!id) { delete P.baseline; return repPrekresli(); }
  const v = REP.vstupy.find(x => x.id === id);
  try { await repNacitajVstup(id); } catch (e) { return repChyba(e, "Plán pre baseline sa nepodarilo načítať"); }
  P.baseline = { plan: id, stavKuDnu: repStavVstupu(v), popis: v ? v.nazov_suboru : "" };
  repPrekresli();
}

// ═══ 31. Kolo R6: denník problému z „Ďalšie kroky“ (NAVRH §17) ═══
// Bunka NEXT STEPS je denník v jednom texte s dátumovými predponami
// („28.5.: preverené; 4.6.: čaká sa…“, aj „1.4.2026 - …“ po riadkoch).
// Rozdelí sa na záznamy; text bez predpony patrí k predošlému záznamu
// (alebo je záznam bez dátumu). Rok bez zápisu = rok stavu ku dňu; dátum
// viac než mesiac PO stave = minulý rok (decembrový záznam čítaný v januári).
// Predpona chce za mesiacom bodku alebo dvojbodku — „1.2 milióna“ dátum nie je.
const REP_DENNIK_PREDPONA = /^(\d{1,2})\.\s?(\d{1,2})(?:\.(\d{4}|\d{2})?|(?=\s*:))\s*[:\-–]?\s*/;
function repDennik(text, stav){
  const rokStavu = +String(stav || "").slice(0, 4) || new Date().getFullYear();
  const out = [];
  for (const kus of String(text || "").split(/\r?\n|;/)) {
    const s = kus.trim();
    if (!s) continue;
    const m = s.match(REP_DENNIK_PREDPONA);
    let iso = null;
    if (m) {
      const d = +m[1], mes = +m[2], r = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : rokStavu;
      const dt = new Date(Date.UTC(r, mes - 1, d));
      if (mes >= 1 && mes <= 12 && dt.getUTCDate() === d && dt.getUTCMonth() === mes - 1) {
        iso = dt.toISOString().slice(0, 10);
        if (!m[3] && stav && repDni(stav, iso) > 31) iso = (r - 1) + iso.slice(4);
      }
    }
    if (iso) out.push({ datum: iso, text: s.slice(m[0].length).trim() });
    else if (out.length) out[out.length - 1].text += (out[out.length - 1].text ? "; " : "") + s;
    else out.push({ datum: null, text: s });
  }
  return out;
}
// Pohyb v problémoch k stavu ku dňu: posledný záznam (nie neskorší než stav),
// dni bez pohybu, pohnuté od minulého reportu (inak za 7 dní), vek otvorených.
// Nezapočítaný problém (anotácia) sa do počtov nedostane — rovnako ako do KPI.
function repPohybIssue(issue, stav, odDna, prah){
  prah = prah || 21;
  const odMinula = !!(odDna && odDna < stav), od = odMinula ? odDna : repPlusDni(stav, -7);
  const riadky = (issue || []).map(z => {
    const zazn = (z.dennik || []).filter(e => e.datum && e.datum <= stav);
    const posl = zazn.reduce((a, e) => (!a || e.datum >= a.datum ? e : a), null);
    return { kluc: z.kluc, id: z.id, oblast: z.oblast, prioritaKluc: z.prioritaKluc, aktivny: z.aktivny, nezapocitat: !!(z.anotacia && z.anotacia.nezapocitat),
      // bez záznamu s dátumom ukáže aspoň text bez dátumu — býva to stav („čaká sa na …“)
      posledny: posl ? posl.datum : null, poslednyText: posl ? posl.text : ((z.dennik || []).find(e => !e.datum) || {}).text || "", dniBezPohybu: posl ? repDni(posl.datum, stav) : null,
      pohnute: zazn.some(e => e.datum > od), vek: z.vznik && z.vznik <= stav ? repDni(z.vznik, stav) : null };
  });
  const akt = riadky.filter(r => r.aktivny && !r.nezapocitat), veky = akt.map(r => r.vek).filter(v => v != null).sort((a, b) => a - b), k = veky.length;
  return { od, odMinula, prah, riadky,
    pohnute: riadky.filter(r => r.pohnute && !r.nezapocitat).length,
    bezPohybu: akt.filter(r => r.dniBezPohybu != null && r.dniBezPohybu >= prah).length,
    bezZaznamu: akt.filter(r => r.posledny == null).length,
    medianVeku: k ? (k % 2 ? veky[(k - 1) / 2] : Math.round((veky[k / 2 - 1] + veky[k / 2]) / 2)) : null,
    zaznamov: (issue || []).reduce((a, z) => a + (z.dennik || []).filter(e => e.datum).length, 0),
    sDennikom: (issue || []).filter(z => (z.dennik || []).some(e => e.datum)).length,
    bezDatumu: (issue || []).filter(z => (z.dennik || []).some(e => !e.datum)).length };
}
function repTabPohyb(P){
  const vaha = { critical: 0, high: 1 }, bez = r => (r.dniBezPohybu == null ? 1e6 : r.dniBezPohybu);
  const rows = P.riadky.filter(r => r.aktivny && !r.nezapocitat && vaha[r.prioritaKluc] != null)
    .sort((a, b) => bez(b) - bez(a) || vaha[a.prioritaKluc] - vaha[b.prioritaKluc] || String(a.id).localeCompare(String(b.id)));
  return { stlpce: [{ n: "ID", w: 0.1 }, { n: "Oblasť", w: 0.12 }, { n: "Priorita", w: 0.08 }, { n: "Posledný záznam", w: 0.11 }, { n: "Bez pohybu", w: 0.09 }, { n: "Posledný krok", w: 0.5 }],
    riadky: rows.map(r => ({ b: [r.id || "—", (r.oblast || []).join(", "), REP_PRIORITA_TXT[r.prioritaKluc], r.posledny ? repDMR(r.posledny) : "bez záznamu",
      r.dniBezPohybu == null ? "—" : r.dniBezPohybu + " d", r.poslednyText],
      farby: { 2: r.prioritaKluc === "critical" ? "red" : "amber", 3: r.posledny ? null : "amber", 4: r.dniBezPohybu != null && r.dniBezPohybu >= P.prah ? "red" : null } })),
    prazdne: "Žiadny aktívny kritický ani vysoký problém." };
}
function repPohybSnimka(P, vybrane){
  return { kluc: "qa-pohyb", typ: "qaTabulka", nazov: "QA: pohyb v problémoch", zahrnuta: vybrane("qa-pohyb"), kicker: "Dohľad kvality", nadpis: "Pohyb v kritických a vysokých problémoch",
    sumar: [{ popis: P.odMinula ? "Pohnuté od " + repDMR(P.od) : "Pohnuté za 7 dní", hodnota: String(P.pohnute), akcent: "blue" },
      { popis: "Bez pohybu " + P.prah + "+ dní", hodnota: String(P.bezPohybu), akcent: P.bezPohybu ? "red" : "green" },
      { popis: "Bez záznamu v denníku", hodnota: String(P.bezZaznamu), akcent: P.bezZaznamu ? "amber" : "green" },
      { popis: "Medián veku otvorených", hodnota: P.medianVeku == null ? "—" : P.medianVeku + " d", akcent: "textSec" }],
    tabulka: repTabPohyb(P) };
}

// ═══ 32. Kolo R8a: Pripravenosť, pole na súbor, náhľad cez celú obrazovku (NAVRH §25.2) ═══
// Vzor je Generátor 4.0 (karta Pripravenosť, drop zóna, náhľad ako overlay s výberom
// na snímke). Štýly tu, nie v appke — patria len reportingu a načítajú sa s ním.
const REP_STYL = [
  ".rep-hlav{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin:0 2px 10px}",
  ".rep-taby{display:flex;gap:2px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:0 2px 12px}",
  ".rep-tab{background:none;border:0;border-bottom:2.5px solid transparent;margin-bottom:-1px;padding:0 14px;min-height:40px;font:inherit;font-weight:600;color:var(--ink-soft);cursor:pointer}",
  ".rep-tab:hover{color:var(--ink)}.rep-tab.on{color:var(--brand);border-bottom-color:var(--brand)}",
  ".rep-sekcia{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--ink-soft);margin:14px 2px 6px}",
  ".rep-pas{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;margin-bottom:10px}",
  ".rep-stav{display:inline-block;padding:1px 8px;border-radius:9px;font-size:12px;font-weight:600;background:var(--bg-deep);color:var(--ink-soft)}",
  ".rep-stav-koncept{background:var(--sfc-info);color:var(--ink-info)}.rep-stav-odoslany{background:var(--sfc-pos);color:var(--ink-pos)}",
  ".rep-vcipy{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}",
  ".rep-vcip{display:inline-block;padding:1px 8px;border-radius:9px;font-size:12px;border:1px solid var(--line);background:var(--paper);color:var(--ink-soft);white-space:nowrap}",
  ".rep-vcip-novy{background:var(--sfc-pos);color:var(--ink-pos);border-color:transparent}.rep-vcip-stary{background:var(--sfc-warn);color:var(--ink-warn);border-color:transparent}",
  ".rep-tab-obd{width:100%;border-collapse:collapse}.rep-tab-obd thead th{text-align:left;font-size:12px;color:var(--ink-soft);font-weight:600;padding:8px 12px;border-bottom:1px solid var(--line)}",
  ".rep-tab-obd td,.rep-tab-obd tbody th{padding:9px 12px;border-top:1px solid var(--line);vertical-align:middle;text-align:left;font-weight:400}",
  ".rep-tab-novy select,.rep-volba select{max-width:100%;min-width:220px;font:inherit;font-size:13px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)}",
  ".rep-skryte{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
  ".rep-novy-sek{padding:12px 16px;margin-bottom:12px}.rep-novy-h{display:flex;gap:8px;align-items:center;margin-bottom:8px}.rep-novy-sek h3{margin:0;font-size:15px}",
  ".rep-krok-c{display:inline-flex;width:24px;height:24px;border-radius:50%;background:var(--brand);color:#fff;font-size:13px;font-weight:700;align-items:center;justify-content:center;flex:none}",
  ".rep-novy-pren{border-left:4px solid var(--brand)}",
  ".rep-poznamka{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-radius:10px;background:var(--sfc-info);color:var(--ink-info);margin:8px 0}",
  ".rep-poznamka-pozor{background:var(--sfc-warn);color:var(--ink-warn)}",
  ".rep-volby{display:flex;gap:8px;flex-wrap:wrap}",
  ".rep-volba{flex:1 1 200px;display:flex;gap:8px;align-items:flex-start;border:1.5px solid var(--line);border-radius:10px;padding:9px 12px;cursor:pointer;background:var(--paper)}",
  ".rep-volba.on{border-color:var(--brand);background:var(--brand-lite)}.rep-volba input{margin-top:3px}",
  ".rep-novy-akcie{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap;margin:4px 2px 20px}",
  ".rep-panel{border:1.5px solid var(--brand);border-radius:12px;padding:10px 12px;margin:-4px 0 12px;background:var(--bg)}",
  ".rep-panel-h{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px}",
  ".rep-obd-hl{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.rep-obd-nav{display:inline-flex;gap:6px;align-items:center}",
  ".rep-obd-nazov{font-size:17px;margin:0 4px}.rep-list{min-width:40px}",
  ".rep-obd-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}@media (max-width:1000px){.rep-obd-grid{grid-template-columns:1fr}}",
  ".rep-obd-grid>div>.card{margin:0 0 12px!important}.rep-obd-k{padding:12px 16px}.rep-obd-k h3{margin:0 0 8px;font-size:15px}",
  ".rep-obd-btn{display:flex;gap:6px;flex-wrap:wrap}",
  ".rep-obd-zm{display:flex;gap:12px;align-items:baseline;padding:6px 0;border-top:1px solid var(--line)}.rep-obd-zm b{min-width:72px;font-size:17px;font-variant-numeric:tabular-nums}",
  ".rep-lepsie{color:var(--pos)}.rep-horsie{color:var(--neg)}",
  ".rep-obd-minis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}",
  ".rep-obd-mini{padding:0;border:1px solid var(--line);border-radius:6px;overflow:hidden;background:#fff;cursor:zoom-in}.rep-obd-mini:hover{border-color:var(--brand)}",
  ".rep-odkaz{background:none;border:0;padding:0;font:inherit;color:var(--brand);text-decoration:underline;cursor:pointer}",
  ".rep-por-vyber{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:0 2px 12px}.rep-por-vyber .mfield{margin:0;min-width:240px}.rep-por-sip{font-size:18px;color:var(--ink-soft);padding-bottom:10px}.rep-por-vyber .csub{flex-basis:100%}",
  ".rep-por-tab td.c,.rep-por-tab th.c{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}",
  ".rep-por-sub{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media (max-width:760px){.rep-por-sub{grid-template-columns:1fr}}",
  ".rep-por-pocty{display:flex;gap:18px;flex-wrap:wrap}.rep-por-pocet{display:flex;flex-direction:column;min-width:90px}.rep-por-pocet b{font-size:22px;line-height:1.2}.rep-por-pocet span{font-size:12px;color:var(--ink-soft)}",
  ".rep-st{font-weight:700;margin-right:6px}",
  ".rep-st-ok{color:var(--pos)}.rep-st-pozor{color:var(--warn)}.rep-st-chyba{color:var(--neg)}.rep-st-treba{color:var(--brand)}.rep-st-volitelne{color:var(--ink-soft)}",
  ".rep-cipy{display:flex;gap:6px;flex-wrap:wrap;margin:0 2px 10px}",
  ".rep-cip{border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:var(--paper);font:inherit;font-size:13px;color:inherit;cursor:pointer}",
  ".rep-drop{border:2px dashed var(--line);border-radius:12px;padding:14px;text-align:center;cursor:pointer;color:var(--ink-soft);margin-bottom:10px}",
  ".rep-drop.rep-drop-na{border-color:var(--brand);background:var(--brand-lite);color:var(--ink)}",
  ".rep-ov{position:fixed;inset:0;z-index:9000;background:var(--bg);display:flex;flex-direction:column}",
  ".rep-ov-lista{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--paper)}",
  ".rep-ov-telo{flex:1;overflow:auto;padding:12px}",
  ".rep-ov-stlpce{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}",
  "@media (max-width:860px){.rep-ov-stlpce{grid-template-columns:1fr}}",
  ".rep-snimka{max-width:1200px;margin:0 auto 12px}.rep-snimka.rep-vyp{opacity:.35}",
  ".rep-snimka-hl{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:0 0 4px;font-size:13px}",
  ".rep-snimka-ram{border:1px solid var(--line);border-radius:6px;overflow:hidden}"
].join("");
function repStyl(){
  if (typeof document === "undefined" || !document.head || REP._styl) return;
  const s = document.createElement("style"); s.id = "repStyl"; s.textContent = REP_STYL + REP_STYL_R8B; document.head.appendChild(s); REP._styl = true;
}

// ── Pripravenosť: čo je hotové, čo chýba a čo má upozornenia; klik vedie na krok ─
// Stavy: ok ✓, pozor ⚠ (dá sa pokračovať), chyba ✗, treba ○ (ďalší povinný krok),
// volitelne – (nepovinné). Počet „hotových“ ráta len povinné položky.
const REP_ST_ZNAK = { ok: "✓", pozor: "⚠", chyba: "✗", treba: "○", volitelne: "–" };
function repProtokolProblemy(p){
  p = p || {}; const dt = p.datumy || {};
  if (p.stat) return (p.nesedi || 0) + (p.kolizia || []).length;
  return (p.duplicitneId || []).length + (p.chybajucePovinne || []).length + (dt.americke || 0) + (dt.bezRoka || 0) + (dt.neplatne || 0) + (p.prazdnyStav || 0);
}
// Cyklus: rad čipov nad krokmi (koncept); čip otvorí krok.
function repPripravenostCyklus(K){
  const O = REP.cyklusObsah, V = O.vstupy || {}, us = O.usudok || {}, Q = K.qa, out = [];
  // Súbory a porovnanie ukazuje pás nad krokmi (R17); tu len register projektu,
  // bez ktorého je report analytickej šablóny neúplný.
  if (K.an && !V.register) out.push({ kluc: "vstupy", nazov: "Register projektu", stav: "pozor", text: "report je bez registra projektu", panel: "subory" });
  const kon = K.kontroly.concat((K.stat && K.stat.kontroly) || []);                // nálezy plánu aj štatistík (R18)
  const ch = kon.filter(k => k.uroven === "chyba").length, up = kon.filter(k => k.uroven === "upozornenie").length;
  out.push({ kluc: "kontrola", nazov: "Kontrola dát", stav: ch ? "chyba" : up ? "pozor" : "ok", text: ch ? ch + " chýb" : up ? up + " upozornení" : "bez nálezov", krok: "kontrola" });
  const ragBez = Q ? Q.rag.filter(d => d.prebite && !((us.rag || {})[d.kluc] || {}).komentar).length : 0;
  const kpiBez = Object.values(us.kpiPrepisy || {}).filter(p => p && p.hodnota && !p.dovod).length;
  const usT = [ragBez ? ragBez + "× RAG bez dôvodu" : "", kpiBez ? kpiBez + "× KPI bez dôvodu" : "", us.prenesene ? "prenesené — overte" : ""].filter(Boolean);
  out.push({ kluc: "usudok", nazov: "Úsudok", stav: usT.length ? "pozor" : "ok", text: usT.length ? usT.join(", ") : "bez otvorených bodov", krok: "usudok" });
  const L = repLayout(K.view, K.tema);
  out.push({ kluc: "nahlad", nazov: "Náhľad", stav: L.problemy.length ? "chyba" : "ok", text: L.problemy.length ? L.problemy.length + " problémov rozloženia" : L.strany.length + " strán", krok: "nahlad" });
  out.push({ kluc: "uzavretie", nazov: "Uzavretie", stav: "treba", text: "po kontrole report uzavrite", krok: "export" });
  return out;
}
function repPripravenostCyklusHtml(K){
  return '<div class="rep-cipy">' + repPripravenostCyklus(K).map(p => '<button type="button" class="rep-cip" data-kluc="' + p.kluc + '" title="' + esc(p.text) + '" onclick="' + (p.panel ? "REP.cyklusPanel=\'" + p.panel + "\'" : "REP.krok=\'" + p.krok + "\'") + ';repPrekresli()">' +
    '<span class="rep-st rep-st-' + p.stav + '">' + REP_ST_ZNAK[p.stav] + "</span>" + esc(p.nazov) + ' <span class="csub" style="margin:0">' + esc(p.text) + "</span></button>").join("") + "</div>";
}

// ── Pole na súbor: plán aj registre, viac naraz; druh rozpozná appka ─
// Plán = .mpp alebo .xml (NAVRH §25.3). XLSX: hárok podľa názvu a hlavička
// podľa stĺpcov registra — vyhrá druh s najvyšším skóre nad prahom (povinné
// stĺpce), inak súbor ostane nerozpoznaný a appka to povie.
function repRozpoznajDruh(X, data, nazov){
  if (/\.(xml|mpp)$/i.test(nazov || "")) return "plan";
  const wb = X.read(data, { type: data instanceof ArrayBuffer ? "array" : "buffer", cellDates: false });
  if (repAnJeRegister(wb.SheetNames)) return "register";
  if (repMdZZosita(X, wb)) return "md";
  const meno = repNorm(nazov || ""), riadky = {};
  for (const m of wb.SheetNames.slice(0, 12)) riadky[m] = X.utils.sheet_to_json(wb.Sheets[m], { header: 1, raw: true, defval: "", blankrows: true }).slice(0, 15);
  let naj = null;
  for (const d of ["issue", "ct", "dep", "zistenia"]) {
    const def = REP_REGISTRE[d], povinne = def.stlpce.filter(s => s.povinny).length;
    for (const m of Object.keys(riadky)) {
      let hl = 0;
      for (const r of riadky[m]) { const mp = repMapujHlavicku(r.map(String), def); hl = Math.max(hl, Object.keys(mp).length + def.stlpce.filter(s => s.povinny && mp[s.kluc] != null).length); }
      const skore = hl + (def.harok.some(h => repNorm(m) === h) ? 3 : def.harok.some(h => repNorm(m).indexOf(h) >= 0) ? 2 : 0) + (def.harok.some(h => meno.indexOf(h) >= 0) ? 1 : 0);
      if (hl >= povinne * 2 + 1 && (!naj || skore > naj.skore)) naj = { druh: d, harok: m, skore };
    }
  }
  if (naj) return naj.druh;
  // Štatistické dáta (R18): nič z vyššieho, ale hárok má tvar tabuľky s počtami
  try { return repStatZXlsx(X, data, { datum: "2000-01-03" }).tabulky.some(t => !t.slabe) ? "stat" : null; }
  catch (e) { console.error("Reporting: rozpoznanie štatistických dát", e); return null; }
}
async function repRozpoznajSubor(f){
  if (/\.(xml|mpp)$/i.test(f.name)) return repRozpoznajDruh(null, null, f.name);
  if (!/\.xls[xm]$/i.test(f.name)) return null;
  const X = await ensureXLSX();
  return repRozpoznajDruh(X, await f.arrayBuffer(), f.name);
}
function repVyberSubor(druh){ REP.importDruh = druh || null; const i = document.getElementById("repDropInput"); if (i) { i.value = ""; i.click(); } }
function repDrop(e){
  e.preventDefault();
  if (e.currentTarget && e.currentTarget.classList) e.currentTarget.classList.remove("rep-drop-na");
  return repImportSubory(e.dataTransfer && e.dataTransfer.files, null);
}
async function repImportSubory(files, druh){
  const zoz = [...(files || [])]; REP.importDruh = null;
  if (!zoz.length) return;
  const vysl = [], davkaSubory = [];
  for (const f of zoz) {
    try {
      const d = druh || await repRozpoznajSubor(f);
      if (!d) { vysl.push({ nazov: f.name, stav: "chyba", text: "nerozpoznaný — plán ako .mpp alebo XML z MS Project, registre ako XLSX (pomôže Šablóna)" }); continue; }
      vysl.push(Object.assign({ nazov: f.name }, await repImportSubor(d, f, { davka: true, davkaSubory: davkaSubory.slice() })));
      if (d === "stat") davkaSubory.push(f.name);
    } catch (e) { console.error("Reporting: import " + f.name, e); vysl.push({ nazov: f.name, stav: "chyba", text: (e && e.message) || String(e) }); }
  }
  REP.importVysledky = vysl;
  await repOtvorProgram(REP.program.id);
  await repPouziNahrate(vysl);
  if (vysl.some(v => v.druh === "plan" && v.stav !== "chyba") && !REP.profil) repOtvorProfil();
}
function repDropHtml(){
  return '<div class="rep-drop" id="repDrop" ondragover="event.preventDefault();this.classList.add(\'rep-drop-na\')" ondragleave="this.classList.remove(\'rep-drop-na\')" ondrop="repDrop(event)" onclick="repVyberSubor()">' +
    (REP.novy && REP.novy.druh === "stat" ? "<b>Pretiahnite sem súbory štatistík</b> alebo kliknite a vyberte — XLSX s počtami po dňoch, týždňoch alebo položkách, aj viac naraz." : "<b>Pretiahnite sem súbory</b> alebo kliknite a vyberte — plán z MS Project (.mpp alebo XML) aj registre (XLSX), aj viac naraz. Druh súboru appka rozpozná.") + "</div>" +
    '<input type="file" id="repDropInput" multiple accept=".xml,.xlsx,.xlsm,.mpp" style="display:none" onchange="repImportSubory(this.files, REP.importDruh)">' + repImportVysledkyHtml();
}
function repImportVysledkyHtml(){
  const V = REP.importVysledky;
  if (!V || !V.length) return "";
  return '<div class="card" style="padding:8px 12px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>Posledný import</b>' +
    '<button class="aabtn" onclick="REP.importVysledky=null;repPrekresli()">Zavrieť</button></div>' +
    V.map(v => '<div style="padding:3px 0;border-top:1px solid var(--line)"><span class="rep-st rep-st-' + (v.stav === "chyba" ? "chyba" : v.stav === "pozor" ? "pozor" : "ok") + '">' +
      REP_ST_ZNAK[v.stav === "chyba" ? "chyba" : v.stav === "pozor" ? "pozor" : "ok"] + "</span><b>" + esc(v.nazov) + "</b> " + (v.druh ? "→ " + esc(REP_DRUHY[v.druh]) + " · " : "") + '<span class="csub" style="margin:0">' + esc(v.text || "") + "</span></div>").join("") + "</div>";
}

// ── Vstupy e-mailom programu (R14, admin_94, č. 319) ─────────────
// Adresa programu = adresa projektu s podadresou +rep-<kód>. Súbor z mailu
// server hneď zašifroval kľúčom programu a čaká tu; načítanie ide tou istou
// cestou ako ručný výber (rozpoznanie druhu, výťah, nový vstup) a až PO uložení
// vstupu sa prijatý súbor vybaví (server šifru zmaže). Súbor, ktorý program
// už má (rovnaký sha256), nový vstup nerobí.
function repPrijemBezTabulky(e){ return !!e && (e.code === "42P01" || e.code === "PGRST205" || e.code === "PGRST202" || /does not exist|could not find/i.test(e.message || "")); }
async function repPrijemNacitaj(id){
  REP.prijate = []; REP.prijemAdresa = null; REP.prijemChyba = ""; REP.prijemBez = false;
  try {
    const [pr, ad] = await Promise.all([
      sb.from("b2b_rep_prijate").select("id, subor_nazov, velkost, sha256, od_koho, predmet, poznamka, stav, vstup_id, spracoval, spracovane, prijate")
        .eq("program_id", id).order("prijate", { ascending: false }).limit(60),
      sb.rpc("b2b_rep_prijem_adresa", { p_program: id }) ]);
    const e = pr.error || ad.error;
    if (e && repPrijemBezTabulky(e)) { REP.prijemBez = true; return; }   // pred admin_94: karta sa nekreslí
    if (e) throw e;
    REP.prijate = pr.data || []; REP.prijemAdresa = ad.data || null;
    if (REP.prijateNove) REP.prijateNove[id] = REP.prijate.filter(x => x.stav === "nove").length;
  } catch (e) { console.error("Reporting: e-mail programu", e); REP.prijemChyba = (e && e.message) || String(e); }
}
function repPrijemAdresa(A){
  if (!A || !A.token) return "";
  return A.alias ? A.alias + "+rep-" + A.kod + "@" + POSTA_DOMENA : A.token + "+rep-" + A.kod + "@" + DOKLADY_DOMENA;
}
function repPrijemVelkost(n){ return n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " kB"; }
function repPrijataHtml(x, pis){
  const tl = [];
  if (x.stav === "nove") {
    if (x.subor_nazov && pis) tl.push('<button class="aabtn pri" onclick="repPrijateNacitaj([\'' + esc(x.id) + '\'])" title="Načítať ako vstup programu — tou istou cestou ako ručne vybraný súbor">Načítať</button>');
    if (x.subor_nazov) tl.push('<button class="aabtn" onclick="repPrijateStiahni(\'' + esc(x.id) + '\')" title="Stiahnuť prijatý súbor">⬇</button>');
    if (pis) tl.push(x.subor_nazov ? '<button class="aabtn" onclick="repPrijateOdmietni(\'' + esc(x.id) + '\')" title="Nepatrí do programu — súbor sa zmaže">Odmietnuť</button>'
      : '<button class="aabtn" onclick="repPrijateVybav(\'' + esc(x.id) + '\', \'spracovane\')" title="Skryť zo zoznamu na načítanie">Beriem na vedomie</button>');
  }
  const vybavene = x.stav === "nove" ? "" : " · " + (x.stav === "odmietnute" ? "odmietnuté" : x.vstup_id ? "načítané" : "vybavené") +
    (repKtoMeno(x.spracoval) ? " · " + esc(repKtoMeno(x.spracoval)) : "") + (x.spracovane ? " · " + esc(repCasText(x.spracovane)) : "");
  return '<div style="padding:6px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div style="min-width:200px;flex:1"><b>' + (x.subor_nazov ? esc(x.subor_nazov) : "✉ mail bez súboru pre reporting") + '</b>' +
    '<div class="csub" style="margin:0">' + (x.velkost ? repPrijemVelkost(x.velkost) + " · " : "") + esc(x.predmet || "(bez predmetu)") + (x.od_koho ? " · od " + esc(x.od_koho) : "") +
    " · " + esc(repCasText(x.prijate)) + vybavene + '</div>' +
    (x.poznamka ? '<div class="csub" style="margin:2px 0 0;white-space:pre-wrap">' + esc(x.poznamka) + '</div>' : "") + '</div>' +
    (tl.length ? '<div style="display:flex;gap:6px">' + tl.join("") + '</div>' : "") + '</div>';
}
function repPrijemHtml(){
  if (REP.prijemBez || !REP.program) return "";
  const pis = repMozemPisat() && REP.program.stav !== "archiv", A = REP.prijemAdresa, adr = repPrijemAdresa(A);
  const vsetky = REP.prijate || [], nove = vsetky.filter(x => x.stav === "nove"), ine = vsetky.filter(x => x.stav !== "nove");
  const nacitatelne = nove.filter(x => x.subor_nazov);
  const adresa = adr ? '<div style="display:flex;gap:6px;margin-top:6px"><input id="repPrijemAdr" value="' + esc(adr) + '" readonly style="flex:1;min-width:0;font-family:ui-monospace,monospace">' +
      '<button class="aabtn" onclick="repPrijemKopiruj()" title="Skopírovať adresu programu">Kopírovať</button></div>' +
      (A.povolene === false ? '<div class="csub" style="margin:4px 0 0;color:var(--warn)">Príjem e-mailov projektu je vypnutý — kým nebude zapnutý, nič sem nepríde.</div>' : "")
    : '<div class="csub" style="margin:4px 0 0">Adresa programu vznikne z e-mailu projektu — vytvorí ho správca projektu v Pracovnom výkaze → Projekt → E-mail projektu.</div>';
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px' + (nove.length ? ";border-color:var(--brand)" : "") + '">' +
    '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>E-mail programu' + (nove.length ? " · 📥 " + nove.length + " čaká" : "") + '</b>' +
    (pis && nacitatelne.length > 1 ? '<button class="aabtn pri" onclick="repPrijateNacitaj()">Načítať všetky (' + nacitatelne.length + ')</button>' : "") + '</div>' +
    '<div class="csub" style="margin:2px 0 0">Prepošlite sem plán z MS Project (.mpp, XML) a registre (XLSX), aj viac naraz. Server ich hneď uloží šifrovane a počkajú tu, kým ich načítate — druh súboru appka rozpozná ako pri ručnom výbere. Text mailu sa neukladá.</div>' +
    adresa + (REP.prijemChyba ? '<div class="csub" style="margin:4px 0 0;color:var(--warn)">Prijaté súbory sa nepodarilo načítať: ' + esc(REP.prijemChyba) + '</div>' : "") +
    (nove.length ? '<div style="margin-top:6px">' + nove.map(x => repPrijataHtml(x, pis)).join("") + '</div>' : "") +
    (ine.length ? '<details style="margin-top:6px"><summary class="csub" style="cursor:pointer;margin:0">Vybavené (' + ine.length + ')</summary>' + ine.map(x => repPrijataHtml(x, pis)).join("") + '</details>' : "") + '</div>';
}
async function repPrijemKopiruj(){
  const e = document.getElementById("repPrijemAdr"); if (!e) return;
  try { await navigator.clipboard.writeText(e.value); oznamPas("Adresa programu skopírovaná."); }
  catch (_) { e.select(); document.execCommand("copy"); }
}
async function repPrijateNacitaj(ids){
  const zoz = (REP.prijate || []).filter(x => x.stav === "nove" && x.subor_nazov && (!ids || ids.includes(x.id)));
  if (!zoz.length) return;
  const vysl = [], polozky = [];
  REP.pracuje = "Načítavam " + (zoz.length > 1 ? zoz.length + " súbory" : zoz[0].subor_nazov) + " z e-mailu…"; repPrekresli();
  for (const x of zoz) {
    try {
      const rovnaky = REP.vstupy.find(v => v.sha256 && v.sha256 === x.sha256);
      if (rovnaky) {
        await b2bEdge("rep_prijate_vybav", { prijate: x.id, stav: "spracovane", vstup: rovnaky.id });
        vysl.push({ nazov: x.subor_nazov, stav: "ok", druh: rovnaky.druh, id: rovnaky.id, text: "rovnaký súbor už program má (" + repCasText(rovnaky.nahrane) + ") — nový vstup nevznikol" });
        continue;
      }
      const { u8 } = await repEdgeGzip({ akcia: "rep_prijate_stiahni", prijate: x.id });
      const f = new File([u8], x.subor_nazov, { lastModified: Date.parse(x.prijate) || Date.now() });
      const druh = await repRozpoznajSubor(f);
      if (!druh) { vysl.push({ nazov: x.subor_nazov, stav: "chyba", text: "nerozpoznaný — plán ako .mpp alebo XML z MS Project, registre ako XLSX (pomôže Šablóna); súbor čaká, môžete ho odmietnuť" }); continue; }
      polozky.push({ x, f, druh });
    } catch (e) { console.error("Reporting: prijatý súbor " + x.subor_nazov, e); vysl.push({ nazov: x.subor_nazov, stav: "chyba", text: (e && e.message) || String(e) }); }
  }
  // Plán prvý — profil a porovnanie oproti minulému stoja na ňom.
  polozky.sort((a, b) => (a.druh === "plan" ? 0 : 1) - (b.druh === "plan" ? 0 : 1));
  for (const { x, f, druh } of polozky) {
    let r;
    try { r = await repImportSubor(druh, f, { davka: true }); }
    catch (e) { console.error("Reporting: import " + x.subor_nazov, e); vysl.push({ nazov: x.subor_nazov, stav: "chyba", text: (e && e.message) || String(e) }); continue; }
    if (r.stav !== "chyba") {
      try { await b2bEdge("rep_prijate_vybav", { prijate: x.id, stav: "spracovane", vstup: r.id || null }); }
      catch (e) { console.error("Reporting: vybavenie " + x.subor_nazov, e); r = Object.assign({}, r, { stav: "pozor", text: r.text + " · v e-maile ostal ako čakajúci (" + ((e && e.message) || e) + ") — ďalšie Načítať ho spojí s týmto vstupom" }); }
    }
    vysl.push(Object.assign({ nazov: x.subor_nazov }, r));
  }
  REP.importVysledky = vysl; REP.pracuje = "";
  await repOtvorProgram(REP.program.id);
  await repPouziNahrate(vysl);
  if (vysl.some(v => v.druh === "plan" && v.stav !== "chyba") && !REP.profil) repOtvorProfil();
}
async function repPrijateStiahni(id){
  try { const { u8, nazov } = await repEdgeGzip({ akcia: "rep_prijate_stiahni", prijate: id }); downloadBlob(new Blob([u8]), nazov); }
  catch (e) { repChyba(e, "Súbor sa nepodarilo stiahnuť"); }
}
async function repPrijateVybav(id, stav){
  try { await b2bEdge("rep_prijate_vybav", { prijate: id, stav }); await repPrijemNacitaj(REP.program.id); repPrekresli(); }
  catch (e) { repChyba(e, "Prijatý súbor sa nepodarilo vybaviť"); }
}
function repPrijateOdmietni(id){
  const x = (REP.prijate || []).find(p => p.id === id);
  if (!x || !confirm("Odmietnuť " + x.subor_nazov + "?\n\nSúbor sa zmaže. V zozname ostane záznam, čo prišlo a kto ho odmietol.")) return;
  return repPrijateVybav(id, "odmietnute");
}

// ── Náhľad cez celú obrazovku (overlay) s výberom priamo na snímke ─
// REP.ov = { balik: "roadmapa" | "qa" | "oba", uprava } — mimo úpravy len to, čo
// pôjde do výstupu; v úprave aj vypnuté strany, stlmené, so zaškrtnutím.
function repManifestText(K){
  const vsetky = K.view.manifest, mimo = vsetky.filter(m => !m.zahrnuta);
  if (K.lenStat) return "Výstup: štatistiky " + repLayout(K.view, K.tema, null, { balik: "roadmapa" }).strany.length + " strán" + (mimo.length ? " · mimo výstupu: " + mimo.map(m => m.nazov).join(", ") : "");
  const Lr = repLayout(K.view, K.tema, null, { balik: "roadmapa" }), Lq = repLayout(K.view, K.tema, null, { balik: "qa" });
  const ns = repStatStrany(K).strany.length;
  return "Výstup: roadmapa " + Lr.strany.length + " strán" + (Lq.strany.length ? " · QA " + Lq.strany.length + " strán" : "") + (ns ? " · štatistiky " + ns + " strán" : "") +
    (mimo.length ? " · mimo výstupu: " + mimo.map(m => m.nazov).join(", ") : "");
}
function repSnimkyHtml(K, balik, uprava){
  const L = repLayout(K.view, K.tema, null, { lenZahrnute: !uprava, balik });
  const manif = K.view.manifest, videne = new Set();
  return L.strany.map(st => {
    const m = manif.find(x => x.kluc === st.kluc) || {}, prva = !videne.has(st.kluc); videne.add(st.kluc);
    return '<div class="rep-snimka' + (m.zahrnuta === false ? " rep-vyp" : "") + '" data-kluc="' + esc(st.kluc) + '"><div class="rep-snimka-hl"><span class="csub" style="margin:0">' + esc(st.nadpis || st.kluc) + "</span>" +
      (uprava && prva ? '<label style="display:flex;gap:4px;align-items:center;margin:0"><input type="checkbox"' + (m.zahrnuta !== false ? " checked" : "") + ' onchange="repVyberSnimky(\'' + esc(st.kluc) + '\', this.checked)"> do výstupu</label>' : "") + "</div>" +
      (uprava && prva ? repPodsekcieHtml(K, st.kluc) : "") +
      '<div class="rep-snimka-ram">' + repSvgStrana(L, st).replace("<svg ", '<svg style="display:block;width:100%;height:auto" ') + "</div></div>";
  }).join("") || '<div class="aempty">Balík nemá strany.</div>';
}
function repOverlayHtml(K){
  const ov = REP.ov, kon = REP.cyklus.stav === "koncept" && !REP.verziaSnimka && repMozemPisat();
  const uprava = !!(ov.uprava && kon), maQa = K.view.manifest.some(m => m.balik === "qa");
  const seg = (b, n) => '<button class="aabtn' + (ov.balik === b ? " pri" : "") + '" onclick="repOverlayBalik(\'' + b + '\')">' + n + "</button>";
  const oblasti = uprava && ov.balik !== "qa" && ov.balik !== "statistiky" ? '<div class="card" style="padding:8px 12px;margin:0 auto 12px;max-width:1200px"><span class="csub" style="margin:0">Oblasti v Gantte a v detailoch: </span>' +
    K.model.drahy.filter(d => !d.chyba).map(d => '<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 0 0"><input type="checkbox"' + (((REP.cyklusObsah.vyber || {}).skryteOblasti || []).includes(d.kluc) ? "" : " checked") + ' onchange="repSkryOblast(\'' + esc(d.kluc) + '\', !this.checked)"> ' + esc(d.kratky) + "</label>").join("") + "</div>" : "";
  const telo = ov.balik === "oba" ? '<div class="rep-ov-stlpce"><div><b>Roadmapa</b>' + repSnimkyHtml(K, "roadmapa", uprava) + "</div><div><b>QA report</b>" + repSnimkyHtml(K, "qa", uprava) + "</div></div>"
    : repSnimkyHtml(K, ov.balik, uprava);
  return '<div class="rep-ov-lista"><b>Náhľad reportu</b><div style="display:flex;gap:4px">' + seg("roadmapa", "Roadmapa") + (maQa ? seg("qa", "QA") + seg("oba", "Vedľa seba") : "") + (K.view.manifest.some(m => m.balik === "statistiky") ? seg("statistiky", "Štatistiky") : "") + "</div>" +
    (kon ? '<button class="aabtn' + (uprava ? " pri" : "") + '" onclick="repOverlayUprava()">✏ Upraviť výber</button>' : "") +
    '<span class="csub" style="margin:0;flex:1;min-width:200px">' + esc(repManifestText(K)) + "</span>" +
    '<button class="aabtn" onclick="repOverlayCelaObrazovka()" title="Celá obrazovka">⛶</button><button class="aabtn" onclick="repOverlayZavri()">Zavrieť (Esc)</button></div>' +
    '<div class="rep-ov-telo">' + oblasti + (uprava && ov.balik !== "qa" && ov.balik !== "statistiky" && REP.profil ? repKpiEditorHtml(K) : "") + telo + "</div>";
}
function repOverlayOtvor(balik){ REP.ov = { balik: balik || "roadmapa", uprava: false }; repOverlayKresli(); }
function repOverlayZavri(){
  REP.ov = null;
  try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (_) { /* celá obrazovka je doplnok */ }
  repOverlayKresli();
}
function repOverlayBalik(b){ if (REP.ov) { REP.ov.balik = b; repOverlayKresli(); } }
function repOverlayUprava(){ if (REP.ov) { REP.ov.uprava = !REP.ov.uprava; repOverlayKresli(); } }
function repOverlayCelaObrazovka(){
  const el = document.getElementById("repOverlay");
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el && el.requestFullscreen) el.requestFullscreen().catch(e => console.error("Reporting: celá obrazovka", e));
  } catch (e) { console.error("Reporting: celá obrazovka", e); }
}
function repOverlayKlaves(e){ if (e.key === "Escape" && REP.ov) repOverlayZavri(); }
// Overlay žije na <body>; kreslí sa pri každom prekreslení reportingu, kým je
// otvorený cyklus. Mimo cyklu (iný pohľad, iný projekt) sa zatvorí sám.
function repOverlayKresli(){
  if (typeof document === "undefined") return;
  let el = document.getElementById("repOverlay");
  const K = REP.ov && REP.pohlad === "cyklus" && REP.cyklus ? (() => { try { return repKontextCyklu(); } catch (e) { console.error(e); return null; } })() : null;
  if (!K) { REP.ov = null; if (el && el.parentNode) el.parentNode.removeChild(el); return; }
  repStyl();
  if (!REP._ovKlaves && document.addEventListener) { document.addEventListener("keydown", repOverlayKlaves); REP._ovKlaves = true; }
  if (!el || !el.parentNode) { el = document.createElement("div"); el.id = "repOverlay"; el.className = "rep-ov"; document.body.appendChild(el); }
  el.innerHTML = repOverlayHtml(K);
}

// ═══ 33. Kolo R8b: KPI dlaždice, tabuľka Issue Logu, „použiť vypočítané“, pomoc ku kroku (NAVRH §25.2) ═══
const REP_STYL_R8B = [
  ".rep-kpi{display:inline-flex;gap:2px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:2px 4px;background:var(--paper);margin:0 6px 6px 0}",
  ".rep-kpi select{max-width:190px}.rep-kpi .rep-kpi-h{font-weight:700;margin:0 4px;white-space:nowrap}",
  ".rep-il{width:100%;border-collapse:collapse}",
  ".rep-il th{position:sticky;top:0;background:var(--paper);text-align:left;font-size:12px;color:var(--ink-soft);padding:4px 6px;border-bottom:1px solid var(--line);z-index:1}",
  ".rep-il td{padding:4px 6px;border-top:1px solid var(--line);vertical-align:top;font-size:13px}",
  ".rep-il tr.rep-il-uzav td{opacity:.6}.rep-il td:nth-child(7){white-space:nowrap}.rep-il td:nth-child(8){min-width:160px}.rep-il .aabtn{padding:3px 10px;font-size:12px}",
  ".rep-pill{display:inline-block;padding:1px 8px;border-radius:9px;font-size:12px;font-weight:600;white-space:nowrap}",
  ".rep-p-critical{background:var(--sfc-neg);color:var(--ink-neg)}.rep-p-high{background:var(--sfc-warn);color:var(--ink-warn)}",
  ".rep-p-medium{background:var(--sfc-info);color:var(--ink-info)}.rep-p-low,.rep-p-uzav{background:var(--bg-deep);color:var(--ink-soft)}.rep-p-akt{background:var(--sfc-pos);color:var(--ink-pos)}",
  ".rep-pomoc{border-left:4px solid var(--brand)}.rep-podsek{padding:4px 8px 6px;font-size:12px;line-height:1.9}.rep-kpi[draggable=true]{cursor:grab}"
].join("");

// ── KPI dlaždice strany Prehľad: výmena z katalógu, poradie, pridanie (najviac 6) ─
// Výber patrí cyklu (vyber.kpi); bez neho platia dlaždice profilu. Katalóg =
// metriky programu, postup každej skupiny a každej zobrazenej oblasti.
function repKpiKluc(k){ return k.typ + (k.typ === "stat" ? ":" + k.snimka + ":" + k.ukaz : k.skupina ? ":" + k.skupina : k.oblast ? ":" + k.oblast : ""); }
function repKpiKandidati(P){
  const out = [{ typ: "postupProgramu" }];
  for (const s of P.skupiny || []) out.push({ typ: "postupSkupiny", skupina: s.kluc, popis: s.nazov });
  for (const o of (P.oblasti || []).filter(o => o.zobrazit !== false)) out.push({ typ: "postupOblasti", oblast: o.kluc, popis: o.kratky || o.nazov });
  for (const t of ["oneskoreneOblasti", "nasadene", "dokoncene", "pomalyPostup", "pocetOblasti", "dniDoKonca", "datumKonca"]) out.push({ typ: t });
  for (const k of repStatKpiKandidati(repStatNastavenie(P))) out.push(k);            // ukazovatele štatistík (R18)
  return out.map(k => Object.assign({ popis: k.popis || REP_KPI_KATALOG[k.typ] || k.typ }, k, { kluc: repKpiKluc(k) }));
}
function repKpiAktualne(){
  const vy = REP.cyklusObsah.vyber || {}, zdroj = vy.kpi && vy.kpi.length ? vy.kpi : ((REP.profil && REP.profil.kpi) || []);
  return zdroj.filter(k => k && k.zap !== false).slice(0, 6).map(k => Object.assign({}, k));
}
function repKpiUloz(zoz){ const vy = REP.cyklusObsah.vyber = REP.cyklusObsah.vyber || {}; vy.kpi = zoz.map(k => { const c = Object.assign({}, k); delete c.kluc; return c; }); repPrekresli(); }
function repKpiPosun(i, smer){ const z = repKpiAktualne(), j = i + smer; if (j < 0 || j >= z.length) return; [z[i], z[j]] = [z[j], z[i]]; repKpiUloz(z); }
function repKpiZmen(i, kluc){ const z = repKpiAktualne(), k = repKpiKandidati(REP.profil).find(x => x.kluc === kluc); if (!k || !z[i]) return; z[i] = k; repKpiUloz(z); }
function repKpiOdober(i){ const z = repKpiAktualne(); if (z.length <= 1) return; z.splice(i, 1); repKpiUloz(z); }
function repKpiPridaj(kluc){ const z = repKpiAktualne(), k = repKpiKandidati(REP.profil).find(x => x.kluc === kluc); if (!k || z.length >= 6) return repPrekresli(); z.push(k); repKpiUloz(z); }
function repKpiZProfilu(){ const vy = REP.cyklusObsah.vyber || {}; delete vy.kpi; repPrekresli(); }
function repKpiEditorHtml(K){
  const P = REP.profil, z = repKpiAktualne(), kand = repKpiKandidati(P), vlastne = !!((REP.cyklusObsah.vyber || {}).kpi || []).length;
  const opt = (kl) => kand.map(k => '<option value="' + esc(k.kluc) + '"' + (k.kluc === kl ? " selected" : "") + ">" + esc(k.popis) + "</option>").join("");
  const chips = z.map((k, i) => {
    const h = repKpiHodnota(k, K.model, P, K.stat), kl = repKpiKluc(k);
    return '<span class="rep-kpi" data-kpi="' + esc(kl) + '" draggable="true" title="Potiahnutím zmeníte poradie" ondragstart="repKpiTahZac(event,' + i + ')" ondragover="event.preventDefault()" ondrop="repKpiTahPust(event,' + i + ')"><button class="aabtn" title="Doľava"' + (i ? "" : " disabled") + ' onclick="repKpiPosun(' + i + ',-1)">◀</button>' +
      '<select onchange="repKpiZmen(' + i + ',this.value)">' + (kand.some(x => x.kluc === kl) ? "" : '<option selected>' + esc(h.popis) + "</option>") + opt(kl) + "</select>" +
      '<span class="rep-kpi-h">' + esc(h.hodnota) + "</span>" +
      '<button class="aabtn" title="Doprava"' + (i < z.length - 1 ? "" : " disabled") + ' onclick="repKpiPosun(' + i + ',1)">▶</button>' +
      '<button class="aabtn" title="Odobrať"' + (z.length > 1 ? "" : " disabled") + ' onclick="repKpiOdober(' + i + ')">✕</button></span>';
  }).join("");
  return '<div class="card" style="padding:10px 14px;margin:0 auto 12px;max-width:1200px"><b>Dlaždice na strane Prehľad (najviac 6)</b><div class="csub" style="margin:2px 0 6px">Výber patrí tomuto reportu' + (vlastne ? "" : ", dnes podľa profilu") + ". Poradie zmeníte potiahnutím alebo šípkami, pole s menom vymení metriku.</div>" + chips +
    (z.length < 6 ? '<select onchange="repKpiPridaj(this.value)"><option value="">+ pridať dlaždicu</option>' + kand.filter(k => !z.some(x => repKpiKluc(x) === k.kluc)).map(k => '<option value="' + esc(k.kluc) + '">' + esc(k.popis) + "</option>").join("") + "</select> " : "") +
    (vlastne ? '<button class="aabtn" onclick="repKpiZProfilu()">Podľa profilu</button>' : "") + "</div>";
}

// ── Tabuľka Issue Logu v úsudku: filter, hľadanie, ★ a Nezapočítať v riadku ─
// Jedno pravidlo viditeľnosti (repIlViditelny) pre kreslenie aj pre filter počas
// písania — ten mení len zobrazenie riadkov (bez prekreslenia, fokus ostane).
function repIlFilter(){ return REP.ilFilter = REP.ilFilter || { q: "", pri: "", stav: "aktivne", hv: false }; }
function repIlViditelny(z, F, hv){
  if (F.stav === "aktivne" && !z.aktivny && !hv.has(z.kluc)) return false;
  if (F.stav === "uzavrete" && z.aktivny) return false;
  if (F.pri && z.prioritaKluc !== F.pri) return false;
  if (F.hv && !hv.has(z.kluc)) return false;
  if (F.q) {
    const t = repNorm([z.id, (z.oblast || []).join(" "), z.popis, z.riesitel, z.stav, z.dalsieKroky].join(" "));
    if (repNorm(F.q).split(/\s+/).some(w => w && t.indexOf(w) < 0)) return false;
  }
  return true;
}
function repIlFiltruj(pole, hodnota){
  const F = repIlFilter();
  if (pole) F[pole] = hodnota;
  const hv = new Set(((REP.cyklusObsah.usudok || {}).kluceOtazky) || []), mapa = REP._ilMapa || new Map();
  let n = 0;
  for (const tr of document.querySelectorAll("#repIlTab tr[data-kluc]")) {
    const z = mapa.get(tr.getAttribute("data-kluc")), vid = !!z && repIlViditelny(z, F, hv);
    tr.style.display = vid ? "" : "none"; if (vid) n++;
  }
  const p = document.getElementById("repIlPocet"); if (p) p.textContent = String(n);
}
function repIssueTabulkaHtml(K){
  const Q = K.qa, us = REP.cyklusObsah.usudok || {}, hv = new Set(us.kluceOtazky || []), F = repIlFilter(), pis = repMozemPisat();
  const pohyb = new Map((((Q.pohyb || {}).riadky) || []).map(p => [p.kluc, p]));
  REP._ilMapa = new Map(Q.issue.map(z => [z.kluc, z]));
  let n = 0;
  const riadky = Q.issue.map(z => {
    const nz = z.anotacia && z.anotacia.nezapocitat, vid = repIlViditelny(z, F, hv), p = pohyb.get(z.kluc);
    if (vid) n++;
    return '<tr data-kluc="' + esc(z.kluc) + '"' + (z.aktivny ? "" : ' class="rep-il-uzav"') + (vid ? "" : ' style="display:none"') + ">" +
      '<td><input type="checkbox" title="Kľúčová otázka ★"' + (hv.has(z.kluc) ? " checked" : "") + ' onchange="repHviezda(\'' + esc(z.kluc) + '\', this.checked)"></td>' +
      "<td><b>" + esc(z.id || "—") + "</b></td><td>" + esc((z.oblast || []).join(", ")) + "</td>" +
      '<td><span class="rep-pill rep-p-' + esc(z.prioritaKluc || "low") + '">' + esc(REP_PRIORITA_TXT[z.prioritaKluc] || z.priorita || "—") + "</span></td>" +
      '<td><span class="rep-pill ' + (z.aktivny ? "rep-p-akt" : "rep-p-uzav") + '">' + esc(z.stav || (z.aktivny ? "aktívny" : "uzavretý")) + "</span></td>" +
      "<td>" + esc(repTerminTxt(z.termin, z.terminText)) + "</td>" +
      "<td>" + (p && p.posledny ? esc(repDM(p.posledny)) + (p.dniBezPohybu >= ((Q.pohyb || {}).prah || 21) ? ' <span style="color:var(--neg)">' + p.dniBezPohybu + " d</span>" : "") : "—") + "</td>" +
      "<td>" + esc(String(z.popis || "").slice(0, 160)) + (nz ? '<div style="color:var(--warn)">nezapočítaný: ' + esc(nz.dovod || "") + "</div>" : "") +
      (pis && (z.aktivny || nz) ? '<div style="margin-top:3px"><button class="aabtn" style="white-space:nowrap" onclick="repIssueNezapocitat(\'' + esc(z.kluc) + "', " + (nz ? "false" : "true") + ')">' + (nz ? "Započítať" : "Nezapočítať") + "</button></div>" : "") + "</td></tr>";
  }).join("");
  const sel = (pole, moz) => '<select onchange="repIlFiltruj(\'' + pole + '\', this.value)">' + moz.map(([v, t]) => '<option value="' + v + '"' + (F[pole] === v ? " selected" : "") + ">" + t + "</option>").join("") + "</select>";
  return '<div class="card" style="padding:10px 14px"><b>Kľúčové otvorené otázky (★)</b> <span class="csub" style="margin:0">vybraných <span id="repHviezdyPocet">' + hv.size + "</span></span>" +
    '<div class="csub" style="margin:2px 0 6px">Issue Log: aktívne → priorita → ID. Označené ★ idú na stranu „Kľúčové otvorené otázky“ a výber sa prenáša do ďalšieho reportu. Nezapočítaný problém ostane v registri, KPI ho nerátajú.</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><input type="search" placeholder="Hľadať ID, oblasť, text…" value="' + esc(F.q) + '" oninput="repIlFiltruj(\'q\', this.value)" style="flex:1;min-width:180px">' +
    sel("pri", [["", "každá priorita"], ["critical", "Critical"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]) +
    sel("stav", [["aktivne", "aktívne a ★"], ["vsetky", "všetky"], ["uzavrete", "uzavreté"]]) +
    '<label style="display:flex;gap:4px;align-items:center;margin:0"><input type="checkbox"' + (F.hv ? " checked" : "") + ' onchange="repIlFiltruj(\'hv\', this.checked)"> len ★</label>' +
    '<span class="csub" style="margin:0">zobrazené <span id="repIlPocet">' + n + "</span> z " + Q.issue.length + "</span></div>" +
    (Q.issue.length ? '<div data-scroll style="max-height:420px;overflow:auto"><table class="rep-il" id="repIlTab"><thead><tr><th>★</th><th>ID</th><th>Oblasť</th><th>Priorita</th><th>Stav</th><th>Termín</th><th>Posledný záznam</th><th>Popis</th></tr></thead><tbody>' + riadky + "</tbody></table></div>"
      : '<div class="csub">Issue Log nemá problémy.</div>') + "</div>";
}

// ── Použiť vypočítané / návrh: prepis sa vráti na hodnotu z dát ─
function repKpiVypocitane(kluc){ const u = repUsudok(); if (u.kpiPrepisy) delete u.kpiPrepisy[kluc]; repPrekresli(); }
function repRagPodlaNavrhu(kluc){ const u = repUsudok(), r = (u.rag || {})[kluc]; if (r) { delete r.farba; if (!Object.keys(r).length) delete u.rag[kluc]; } repPrekresli(); }

// ── Pomoc ku kroku cyklu: čo tu urobiť a kam ďalej, bez odchodu z reportu ─
const REP_KROKY_PORADIE = ["kontrola", "usudok", "nahlad", "export"];
const REP_KROKY_NAZOV = { kontrola: "Kontrola dát", usudok: "Úsudok", nahlad: "Náhľad a výber", export: "Export" };
const REP_POMOC = {
  kontrola: "Prejdite chyby v pláne a súhrn registrov. Appka chyby len ukáže — opravuje ich PMO v zdroji. Záväzky a zápisy oblastí v registroch tu spárujete ručne, s dôvodom.",
  usudok: "Napíšte exekutívny súhrn a poznámky k oblastiam, potvrďte hodnotenie RAG (iná farba než návrh potrebuje dôvod) a v tabuľke Issue Logu označte kľúčové otázky ★.",
  nahlad: "Odznačte strany a oblasti, ktoré do reportu nepatria, a vyberte dlaždice a tému. ⛶ Cez celú obrazovku vidíte report tak, ako odíde.",
  export: "Stiahnite PowerPoint, PDF, HTML alebo XLSX a e-mail pre Outlook. Keď report odišiel, uzavrite ho — súbory a úsudok sa zamknú do snímky."
};
function repPomocHtml(){
  if (!REP.pomoc) return "";
  const k = REP.krok || "kontrola", i = REP_KROKY_PORADIE.indexOf(k), dalsi = REP_KROKY_PORADIE[i + 1];
  return '<div class="card rep-pomoc" style="padding:10px 14px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>' + (i + 1) + ". " + esc(REP_KROKY_NAZOV[k] || k) + " — čo tu urobiť</b>" +
    '<button class="aabtn" onclick="REP.pomoc=false;repPrekresli()">Zavrieť</button></div><div style="margin:4px 0 8px">' + esc(REP_POMOC[k] || "") + "</div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (dalsi ? '<button class="aabtn pri" onclick="REP.krok=\'' + dalsi + '\';repPrekresli()">Ďalej: ' + esc(REP_KROKY_NAZOV[dalsi]) + " →</button>" : "") +
    '<button class="aabtn" onclick="otvorNavod(\'b2b_report\',\'reporting\')">Celý návod</button></div></div>';
}

// ═══ 34. Registre s verziami (R10, NAVRH §25.4, č. 310) ═══════════════
// Issue Log, Commitment Tracker a Dependency Log sa dajú upraviť v appke. Každé
// uloženie je nový vstup (verzia) s dnešným dátumom a tým, kto ho uložil — ako
// import, len zdrojom je appka; pôvodným súborom verzie je XLSX v tvare šablóny
// z tej istej mriežky. Bunky → riadky ide JEDNÝM pravidlom s importom
// (repRegisterZRiadkov). Vymazaný riadok ostane v predošlých verziách.
// Plán sa neupravuje — zdrojom pravdy je MS Project.
const REP_REG_UPRAVITELNE = ["issue", "ct", "dep"];
const REP_REG_SUHRN = { issue: ["popis", "priorita", "stav", "termin"], ct: ["dodavka", "brana", "baseline"], dep: ["nazov", "stav", "dopad", "potrebne"] };
const REP_REG_DLHE = ["popis", "dopad", "riesenie", "rozhodnutie", "poznamka", "dalsieKroky", "dod"];

// Verzia registra → mriežka buniek (ako v Exceli). Osobné stĺpce, ktoré import
// vynechal, sa nevracajú. CT: stĺpce záväzkov podľa dodávateľov a riadky sekcií.
function repRegisterNaMriezku(obsah, druh){
  const def = REP_REGISTRE[druh], R = (obsah && obsah.riadky) || [], P = (obsah && obsah.protokol) || {};
  const stlpce = def.stlpce.filter(s => !s.osoba || R.some(z => z[s.kluc] !== undefined));
  const dod = def.siroky ? ((P.dodavatelia || []).length ? P.dodavatelia.slice() : [...new Set(R.flatMap(z => (z.commity || []).map(c => c.dodavatel)))]) : [];
  const bunka = (z, s) => s.typ === "datum" ? (z[s.kluc] ? repDMR(z[s.kluc]) : (z[s.kluc + "Text"] || ""))
    : s.viac ? (z[s.kluc] || []).join("; ") : z[s.kluc] == null ? "" : String(z[s.kluc]);
  const commit = c => !c ? "" : c.stav === "datum" ? repDMR(c.datum) : c.stav === "x" ? "x" : c.stav === "dodane" ? "dodané" : (c.text || (c.stav === "na" ? "N/A" : ""));
  const riadky = [];
  let sekcia = "";
  for (const z of R) {
    if (def.siroky && (z.sekcia || "") !== sekcia) { sekcia = z.sekcia || ""; if (sekcia) riadky.push({ sekcia }); }
    riadky.push({ bunky: stlpce.map(s => bunka(z, s)).concat(dod.map(d => commit((z.commity || []).find(c => c.dodavatel === d)))), kluc: z.kluc });
  }
  return { druh, hlavicka: stlpce.map(s => s.nazov).concat(dod.map(d => "Commit " + d)), stlpce: stlpce.map(s => s.kluc), dod, riadky };
}
function repMriezkaNaRiadky(M){
  const n = M.hlavicka.length;
  return [M.hlavicka.slice()].concat(M.riadky.map(r => r.sekcia != null ? ["■ " + r.sekcia].concat(Array(n - 1).fill("")) : r.bunky.slice()));
}
function repMriezkaParse(M){
  const osoby = {};
  for (const s of REP_REGISTRE[M.druh].stlpce) if (s.osoba) osoby[s.kluc] = M.stlpce.includes(s.kluc);
  const r = repRegisterZRiadkov(repMriezkaNaRiadky(M), M.druh, { osoby }, { harok: REP_REGISTRE[M.druh].nazov });
  // Riadok bez ID má identitu podľa čísla riadka v hárku — z mriežky by vyšla iná,
  // preto si nesie pôvodnú (anotácie a rozdiel verzií na nej stoja).
  for (const z of r.riadky) { const g = M.riadky[z.riadok - 2]; if (/^riadok/.test(z.kluc) && g && /^riadok/.test(g.kluc || "")) z.kluc = g.kluc; }
  return r;
}
// XLSX verzie: hárok v tvare šablóny, dátumy ako dátumové bunky — import ho prečíta späť.
function repRegisterXlsx(X, F, M){
  const rows = repMriezkaNaRiadky(M), def = REP_REGISTRE[M.druh];
  const datum = new Set(M.stlpce.map((k, i) => (def.stlpce.find(s => s.kluc === k) || {}).typ === "datum" ? i : -1).filter(i => i >= 0));
  M.dod.forEach((_, j) => datum.add(M.stlpce.length + j));
  const telo = rows.slice(1).map(r => r.map((v, i) => { if (!datum.has(i) || !v) return v; const d = repDatumZBunky(v); return d.datum && !d.problem ? repXlsxDatum(d.datum) : v; }));
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, repXlsxHarok(X, rows[0], telo), def.nazov.slice(0, 31));
  return repXlsxDopln(F, new Uint8Array(X.write(wb, { type: "array", bookType: "xlsx" })));
}

// Rozdiel dvoch verzií po riadkoch (identita = kľúč importu, pri CT kód záväzku).
function repRegRozdiel(pred, teraz, druh){
  const def = REP_REGISTRE[druh], kl = z => (druh === "ct" ? z.kod : z.kluc) || ("riadok" + z.riadok);
  const hodnoty = z => def.stlpce.map(s => JSON.stringify(z[s.kluc] == null || z[s.kluc] === "" ? null : z[s.kluc]) + (s.typ === "datum" ? "|" + (z[s.kluc + "Text"] || "") : ""))
    .concat(def.siroky ? [JSON.stringify((z.commity || []).map(c => [c.dodavatel, c.stav, c.datum || c.text || ""]))] : []);
  const P = new Map((pred || []).map(z => [kl(z), z])), N = new Map((teraz || []).map(z => [kl(z), z]));
  const out = { pridane: [], zmazane: [], upravene: [] };
  for (const [k, z] of N) {
    const p = P.get(k);
    if (!p) { out.pridane.push(z.id || k); continue; }
    const a = hodnoty(p), b = hodnoty(z), polia = [];
    def.stlpce.forEach((s, i) => { if (a[i] !== b[i]) polia.push(s.nazov); });
    if (def.siroky && a[a.length - 1] !== b[b.length - 1]) polia.push("Commit");
    if (polia.length) out.upravene.push({ id: z.id || k, polia });
  }
  for (const [k, p] of P) if (!N.has(k)) out.zmazane.push(p.id || k);
  return out;
}
function repRegRozdielPocty(r){ return { pridane: r.pridane.length, upravene: r.upravene.length, zmazane: r.zmazane.length }; }
function repRegRozdielText(o){ return o ? "+" + (o.pridane || 0) + " / ~" + (o.upravene || 0) + " / −" + (o.zmazane || 0) : ""; }
function repCasText(ts){
  if (!ts) return "";
  const d = new Date(ts); if (isNaN(d)) return String(ts).slice(0, 10);
  return d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
// Meno podľa používateľa (vstupy a registre nesú user id) aj podľa osoby (zistenia).
function repKtoMeno(id){ const o = ((typeof B2B !== "undefined" && B2B.d && B2B.d.osoby) || []).find(x => x.user_id === id || x.id === id); return o ? o.meno || "" : ""; }
function repZdrojVerzie(v){ const p = v.protokol || {}; if (v.druh === "stat" && !p.zdroj) return repStatZdrojText(v); return p.zdroj === "aplikacia" ? "úprava v appke" : p.zdroj === "obnova" ? "obnovená staršia verzia" : (v.nazov_suboru || "import"); }

// Uloženie verzie (úprava aj obnova): výťah + protokol ako pri importe, súbor = XLSX z mriežky.
async function repUlozVerziuRegistra(M, extra, nazov){
  const r = repMriezkaParse(M);
  const X = await ensureXlsxStyle(), F = await ensureFflate();
  const u8 = repRegisterXlsx(X, F, M), sha = await b2bSha256(u8);
  const protokol = Object.assign({}, r.protokol, extra), obsah = { riadky: r.riadky, protokol };
  const d = await b2bEdge("rep_vstup_nahraj", { program: REP.program.id, druh: M.druh, nazov, sha256: sha, velkost: u8.length, datum_suboru: repDnes(), protokol: repProtokolOrez(protokol), obsah });
  REP.plany[d.id] = obsah;
  try { await b2bEdgeSubor({ akcia: "rep_vstup_povodny", vstup: d.id }, F.gzipSync(u8)); }
  catch (e) { console.error("Reporting: XLSX verzie sa neuložil", e); alert("Verzia sa uložila, jej XLSX nie (" + ((e && e.message) || e) + "). Report sa dá zostaviť."); }
  return d.id;
}
// Novšia verzia, ktorá medzičasom pribudla (druhý človek uložil alebo importoval).
async function repRegNovsia(druh, odId){
  const q = await sb.from("b2b_rep_vstupy").select("id, nahral, nahrane, nazov_suboru, protokol").eq("program_id", REP.program.id).eq("druh", druh).order("nahrane", { ascending: false }).limit(1);
  if (q.error) throw q.error;
  const v = (q.data || [])[0];
  return v && v.id !== odId ? v : null;
}

async function repRegOtvor(druh, vstupId){
  const v = vstupId ? REP.vstupy.find(x => x.id === vstupId) : repPosledny(druh);
  if (!v) return alert(REP_DRUHY[druh] + " zatiaľ nie je nahraný — najprv ho nahrajte z Excelu (pomôže Šablóna).");
  REP.pracuje = "Otváram " + REP_DRUHY[druh] + "…"; repPrekresli();
  try {
    const obsah = await repNacitajVstup(v.id), posl = repPosledny(druh);
    const M = repRegisterNaMriezku(obsah, druh);
    M.riadky.forEach(r => { r.stav = ""; });
    REP.reg = Object.assign(M, { vstupId: v.id, starsia: !!(posl && posl.id !== v.id), zmenene: false, otvoreny: null, zmazane: [], povodne: obsah.riadky || [] });
    REP.pohlad = "register"; REP.pracuje = "";
  } catch (e) { return repChyba(e, "Register sa nepodarilo otvoriť"); }
  repPrekresli();
}
function repRegMozemPisat(){ const E = REP.reg; return !!E && !E.starsia && repMozemPisat() && REP.program.stav !== "archiv" && !repJeUzky(); }
function repRegHtml(){
  const E = REP.reg, def = REP_REGISTRE[E.druh], pis = repRegMozemPisat(), v = REP.vstupy.find(x => x.id === E.vstupId) || {};
  const ix = k => E.stlpce.indexOf(k), sum = REP_REG_SUHRN[E.druh].map(ix).filter(i => i >= 0), idI = ix("id");
  const defS = i => i < E.stlpce.length ? def.stlpce.find(s => s.kluc === E.stlpce[i]) : { kluc: "commit", nazov: E.hlavicka[i], typ: "datum" };
  const odznak = r => r.stav === "novy" ? ' <span class="rep-pill rep-p-akt">nový</span>' : r.stav === "upraveny" ? ' <span class="rep-pill rep-p-medium">upravený</span>' : "";
  const pole = (r, i, c) => {
    const s = defS(c), val = esc(r.bunky[c] || ""), dis = pis ? "" : " disabled", dlhe = !s.ciselnik && REP_REG_DLHE.includes(s.kluc);
    const vstup = dlhe ? '<textarea rows="2" style="' + REP_TEXTAREA + '"' + dis + ' onchange="repRegUprav(' + i + "," + c + ',this.value)">' + val + "</textarea>"
      : '<input value="' + val + '"' + (s.ciselnik ? ' list="repRegCis_' + s.ciselnik + '"' : "") + (s.typ === "datum" ? ' placeholder="d. m. rrrr"' : "") + dis + ' onchange="repRegUprav(' + i + "," + c + ',this.value)">';
    return '<div class="mfield" style="flex:1;min-width:' + (dlhe ? 260 : 150) + 'px"><label>' + esc(E.hlavicka[c]) + "</label>" + vstup + "</div>";
  };
  const karta = (r, i) => {
    if (r.sekcia != null) return '<div class="csub" style="margin:12px 2px 4px;font-weight:700">■ ' + esc(r.sekcia) + "</div>";
    const hl = "<b>" + esc(r.bunky[idI] || "(bez ID)") + "</b>" + odznak(r) + sum.map(c => r.bunky[c] ? ' <span class="csub" style="margin:0">· ' + esc(String(r.bunky[c]).slice(0, 90)) + "</span>" : "").join("");
    return '<details class="card rep-reg-r" data-rr="' + i + '" style="padding:8px 12px;margin-bottom:6px"' + (E.otvoreny === i ? " open" : "") + '><summary style="cursor:pointer">' + hl + "</summary>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + E.hlavicka.map((_, c) => pole(r, i, c)).join("") + "</div>" +
      (pis ? '<div style="display:flex;justify-content:flex-end"><button class="aabtn" onclick="repRegVymaz(' + i + ')">Vymazať riadok</button></div>' : "") + "</details>";
  };
  const cis = [...new Set(def.stlpce.filter(s => s.ciselnik).map(s => s.ciselnik))].map(c => '<datalist id="repRegCis_' + c + '">' + (REP_CISELNIKY[c] || []).map(p => '<option value="' + esc(p.nazov) + '">').join("") + "</datalist>").join("");
  const hlav = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin:0 2px 10px">' +
    '<div><button class="aabtn" onclick="repRegOdist()">‹ ' + esc(REP.program.nazov) + '</button> <b style="margin-left:6px">' + esc(def.nazov) + '</b> <span class="csub" style="margin:0">verzia z ' + esc(repCasText(v.nahrane)) +
    (repKtoMeno(v.nahral) ? " · " + esc(repKtoMeno(v.nahral)) : "") + " · " + esc(repZdrojVerzie(v)) + '</span> <span id="repRegStav" class="csub" style="margin:0;color:var(--neg)">' + (E.zmenene ? "· neuložené zmeny" : "") + "</span></div>" +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (pis ? '<button class="aabtn" onclick="repRegNovy()">+ Nový riadok</button>' : "") +
    '<button class="aabtn" onclick="repRegExport()">⬇ XLSX</button>' +
    (pis ? '<button class="aabtn" onclick="repRegZahod()">Zahodiť zmeny</button><button class="aabtn pri" onclick="repRegUloz()">Uložiť ako novú verziu</button>' : "") +
    (E.starsia && repMozemPisat() && REP.program.stav !== "archiv" ? '<button class="aabtn pri" onclick="repRegObnov()">Obnoviť túto verziu</button>' : "") + "</div></div>";
  const info = E.starsia ? '<div class="card" style="padding:8px 12px;margin-bottom:10px;border-color:var(--warn)"><b>Staršia verzia — len na čítanie.</b> ' + repRegRozdielHtml() + "</div>"
    : '<div class="csub" style="margin:0 2px 8px">Uloženie vytvorí novú verziu s dnešným dátumom; predošlé verzie ostanú v histórii programu aj s vymazanými riadkami. Hodnoty číselníkov (stav, priorita) sa čítajú rovnako ako z Excelu.' +
      (pis ? "" : repJeUzky() ? " Upravuje sa na počítači." : "") + "</div>";
  const filtr = '<input type="search" placeholder="Hľadať v registri…" oninput="repRegFiltruj(this.value)" style="width:100%;max-width:420px;margin:0 2px 8px">';
  const zmaz = E.zmazane.length ? '<details style="margin-top:10px"><summary class="csub" style="cursor:pointer">Vymazané v tejto verzii (' + E.zmazane.length + ")</summary>" +
    E.zmazane.map((x, j) => '<div class="card" style="padding:8px 12px;margin:6px 0;opacity:.7"><b>' + esc(x.r.bunky[idI] || "(bez ID)") + "</b>" + sum.map(c => x.r.bunky[c] ? " · " + esc(String(x.r.bunky[c]).slice(0, 80)) : "").join("") +
      ' <button class="aabtn" onclick="repRegVrat(' + j + ')">Vrátiť</button></div>').join("") + "</details>" : "";
  return cis + hlav + info + filtr + (E.riadky.map(karta).join("") || '<div class="aempty">Register je prázdny.</div>') + zmaz;
}
function repRegRozdielHtml(){
  const E = REP.reg, posl = repPosledny(E.druh), teraz = posl && REP.plany[posl.id];
  if (!teraz) return '<button class="aabtn" onclick="repRegRozdielNacitaj()">Rozdiel oproti poslednej verzii</button>';
  const r = repRegRozdiel(E.povodne, teraz.riadky || [], E.druh), zoz = (n, a) => a.length ? "<div><b>" + n + ":</b> " + esc(a.slice(0, 40).join(", ")) + (a.length > 40 ? " …" : "") + "</div>" : "";
  return '<div class="csub" style="margin:4px 0 0">Posledná verzia oproti tejto: ' + repRegRozdielText(repRegRozdielPocty(r)) + "</div>" + zoz("Pribudli", r.pridane) + zoz("Vymazané", r.zmazane) +
    zoz("Upravené", r.upravene.map(u => u.id + " (" + u.polia.join(", ") + ")"));
}
async function repRegRozdielNacitaj(){ try { await repNacitajVstup(repPosledny(REP.reg.druh).id); } catch (e) { return repChyba(e, "Poslednú verziu sa nepodarilo načítať"); } repPrekresli(); }
function repRegFiltruj(q){
  const w = repNorm(q).split(/\s+/).filter(Boolean), E = REP.reg;
  for (const el of document.querySelectorAll(".rep-reg-r")) {
    const r = E.riadky[+el.getAttribute("data-rr")], t = r ? repNorm(r.bunky.join(" ")) : "";
    el.style.display = w.every(x => t.indexOf(x) >= 0) ? "" : "none";
  }
}
function repRegZmena(i){
  const E = REP.reg, r = E.riadky[i];
  if (r && r.stav !== "novy") r.stav = "upraveny";
  E.zmenene = true; E.otvoreny = i;
  const el = document.getElementById("repRegStav"); if (el) el.textContent = "· neuložené zmeny";
}
function repRegUprav(i, c, v){
  const r = REP.reg.riadky[i];
  if (!r || r.sekcia != null) return;
  r.bunky[c] = String(v == null ? "" : v).trim();
  repRegZmena(i);
}
function repRegNovy(){
  const E = REP.reg;
  E.riadky.push({ bunky: Array(E.hlavicka.length).fill(""), stav: "novy" });
  repRegZmena(E.riadky.length - 1); repPrekresli();
}
function repRegVymaz(i){
  const E = REP.reg, r = E.riadky[i];
  if (!r || !confirm("Vymazať riadok " + (r.bunky[E.stlpce.indexOf("id")] || "(bez ID)") + "?\n\nV novej verzii registra nebude; predošlé verzie ho zachovajú v histórii.")) return;
  E.zmazane.push({ r, i }); E.riadky.splice(i, 1);
  E.zmenene = true; E.otvoreny = null; repPrekresli();
}
function repRegVrat(j){
  const E = REP.reg, x = E.zmazane.splice(j, 1)[0];
  if (!x) return;
  E.riadky.splice(Math.min(x.i, E.riadky.length), 0, x.r);
  E.zmenene = true; repPrekresli();
}
async function repRegZahod(){
  const E = REP.reg;
  if (E.zmenene && !confirm("Zahodiť neuložené zmeny registra?")) return;
  return repRegOtvor(E.druh, E.vstupId);
}
function repRegOdist(){
  if (REP.reg && REP.reg.zmenene && !confirm("Register má neuložené zmeny. Odísť bez uloženia?")) return;
  REP.reg = null; REP.pohlad = "program"; repPrekresli();
}
async function repRegExport(){
  try {
    const E = REP.reg, X = await ensureXlsxStyle(), F = await ensureFflate();
    downloadBlob(new Blob([repRegisterXlsx(X, F, E)], { type: REP_MIME.xlsx }), (REP.program.kod || "program") + "_" + REP_REGISTRE[E.druh].nazov.replace(/\s+/g, "") + "_" + repDnes() + ".xlsx");
  } catch (e) { repChyba(e, "Export registra sa nepodaril"); }
}
async function repRegUloz(){
  const E = REP.reg;
  if (!E || !E.zmenene) return alert("Žiadna zmena — verzia sa neukladá.");
  try {
    const r = repMriezkaParse(E), o = repRegRozdielPocty(repRegRozdiel(E.povodne, r.riadky, E.druh)), p = r.protokol;
    const pozor = [p.bezId ? p.bezId + " riadkov bez ID" : "", p.duplicitneId.length ? "opakované ID: " + p.duplicitneId.slice(0, 5).join(", ") : "",
      Object.keys(p.nezname).length ? "neznáme hodnoty: " + Object.entries(p.nezname).map(([k, a]) => k + " " + a.slice(0, 3).join(", ")).join("; ") : ""].filter(Boolean);
    if (!confirm("Uložiť " + REP_REGISTRE[E.druh].nazov + " ako novú verziu z " + repDMR(repDnes()) + "?\n\nOproti otvorenej verzii: " + repRegRozdielText(o) + " (nové / upravené / vymazané riadky)." +
      (pozor.length ? "\n\nPozor: " + pozor.join(" · ") : "") + "\n\nPredošlé verzie ostanú v histórii.")) return;
    REP.pracuje = "Kontrolujem, či medzičasom nepribudla novšia verzia…"; repPrekresli();
    const nov = await repRegNovsia(E.druh, E.vstupId);
    if (nov && !confirm("Medzičasom pribudla novšia verzia (" + repCasText(nov.nahrane) + (repKtoMeno(nov.nahral) ? ", " + repKtoMeno(nov.nahral) : "") + ").\nVaša verzia ju nahradí a jej zmeny v nej nebudú. Uložiť aj tak?")) { REP.pracuje = ""; repPrekresli(); return; }
    REP.pracuje = "Ukladám novú verziu…"; repPrekresli();
    await repUlozVerziuRegistra(E, { zdroj: "aplikacia", zaklad: E.vstupId, oproti: o }, (REP.program.kod || "program") + "_" + REP_REGISTRE[E.druh].nazov.replace(/\s+/g, "") + "_" + repDnes() + "_appka.xlsx");
    REP.reg = null; REP.pracuje = "";
    await repOtvorProgram(REP.program.id);
    REP.importVysledky = [{ nazov: REP_REGISTRE[E.druh].nazov, stav: "ok", druh: E.druh, text: "nová verzia z appky · " + repRegRozdielText(o) }];
    repPrekresli();
  } catch (e) { repChyba(e, "Novú verziu sa nepodarilo uložiť"); }
}
async function repRegObnov(){
  const E = REP.reg, v = REP.vstupy.find(x => x.id === E.vstupId) || {};
  if (!confirm("Obnoviť verziu z " + repCasText(v.nahrane) + " ako novú (najnovšiu) verziu?\n\nTerajšia posledná verzia ostane v histórii.")) return;
  try {
    const posl = repPosledny(E.druh), teraz = posl ? await repNacitajVstup(posl.id) : null;
    const o = teraz ? repRegRozdielPocty(repRegRozdiel(teraz.riadky || [], repMriezkaParse(E).riadky, E.druh)) : null;
    REP.pracuje = "Obnovujem verziu…"; repPrekresli();
    await repUlozVerziuRegistra(E, { zdroj: "obnova", zaklad: E.vstupId, oproti: o }, (REP.program.kod || "program") + "_" + REP_REGISTRE[E.druh].nazov.replace(/\s+/g, "") + "_" + repDnes() + "_obnova.xlsx");
    REP.reg = null; REP.pracuje = "";
    await repOtvorProgram(REP.program.id);
  } catch (e) { repChyba(e, "Verziu sa nepodarilo obnoviť"); }
}

// História verzií vstupu v programe: kto, kedy, zdroj, +N / ~N / −N; otvoriť, stiahnuť súbor.
function repHistoriaHtml(druh){
  const V = REP.vstupy.filter(v => v.druh === druh);
  if (!V.length) return "";
  const riadok = (v, k) => '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;padding:4px 0;border-top:1px dashed var(--line)">' +
    '<div class="csub" style="margin:0">' + (k === 0 ? "<b>posledná</b> · " : "") + esc(repCasText(v.nahrane)) + (repKtoMeno(v.nahral) ? " · " + esc(repKtoMeno(v.nahral)) : "") + " · " + esc(repZdrojVerzie(v)) +
    ((v.protokol || {}).oproti ? " · " + repRegRozdielText(v.protokol.oproti) : "") + "</div>" +
    '<div style="display:flex;gap:6px">' + (REP_REG_UPRAVITELNE.includes(druh) ? '<button class="aabtn" onclick="repRegOtvor(\'' + druh + "','" + v.id + "')\">" + (k === 0 ? "Otvoriť" : "Zobraziť") + "</button>" : "") +
    (v.povodny_velkost ? '<button class="aabtn" onclick="repStiahniPovodny(\'' + v.id + "')\">⬇ súbor</button>" : "") + "</div></div>";
  return '<details style="margin:4px 0 0"><summary class="csub" style="cursor:pointer;margin:0">História verzií (' + V.length + ")</summary>" + V.map(riadok).join("") + "</details>";
}
// Súbor zo servera: gzip v tele, názov a sha256 pôvodného súboru v hlavičke —
// pôvodný súbor vstupu aj súbor prijatý e-mailom (R14).
async function repEdgeGzip(telo){
  const tok = await ziskajToken(); if (!tok) throw new Error(CHYBA_SESSION);
  const res = await fetch(SUPABASE_URL + "/functions/v1/b2b", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + tok }, body: JSON.stringify(telo) });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.chyba || ("b2b odpovedal " + res.status)); }
  const F = await ensureFflate(), u8 = F.gunzipSync(new Uint8Array(await res.arrayBuffer()));
  const nazov = decodeURIComponent(res.headers.get("x-b2b-nazov") || "subor.gz").replace(/\.gz$/, "");
  if (res.headers.get("x-b2b-sha256") && (await b2bSha256(u8)) !== res.headers.get("x-b2b-sha256")) throw new Error("súbor nesedí s odtlačkom zo servera");
  return { u8, nazov };
}
async function repStiahniPovodny(id){
  try { const { u8, nazov } = await repEdgeGzip({ akcia: "rep_vstup_povodny_stiahni", vstup: id }); downloadBlob(new Blob([u8]), nazov); }
  catch (e) { repChyba(e, "Súbor sa nepodarilo stiahnuť"); }
}

// Register zistení: vymazanie v novej verzii a história verzií (server ich drží všetky).
function repZistVymaz(i){
  const R = REP.registre.zistenia, z = R.obsah.riadky[i];
  if (!z || !confirm("Vymazať zistenie " + z.id + "?\n\nV novej verzii registra nebude; predošlé verzie ho zachovajú a jeho ID sa znova nepoužije.")) return;
  R.obsah.dalsieCislo = repZisteniaDalsieId(R.obsah).dalsieCislo - 1;   // pred vymazaním: najvyššie ID ostane obsadené
  R.obsah.riadky.splice(i, 1);
  R.zmenene = true; REP.zistOtvorene = null; repPrekresli();
}
async function repZistHistoria(){
  try {
    const q = await sb.from("b2b_rep_registre_verzie").select("verzia, upravil, upravene").eq("program_id", REP.program.id).eq("druh", "zistenia").order("verzia", { ascending: false });
    if (q.error) throw q.error;
    REP.zistHist = q.data || [];
  } catch (e) { return repChyba(e, "Históriu registra sa nepodarilo načítať"); }
  repPrekresli();
}
function repZistHistoriaHtml(){
  const H = REP.zistHist, R = REP.registre.zistenia;
  const telo = !H ? '<div class="csub">Načítavam…</div>' : !H.length ? '<div class="csub">Register zatiaľ nemá uloženú verziu.</div>' : H.map(h =>
    '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;padding:4px 0;border-top:1px dashed var(--line)"><div class="csub" style="margin:0">' +
    (h.verzia === R.verzia ? "<b>aktuálna</b> · " : "") + "verzia " + h.verzia + " · " + esc(repCasText(h.upravene)) + (repKtoMeno(h.upravil) ? " · " + esc(repKtoMeno(h.upravil)) : "") + "</div>" +
    (h.verzia !== R.verzia ? '<button class="aabtn" onclick="repZistZobrazVerziu(' + h.verzia + ')">Zobraziť</button>' : "") + "</div>").join("");
  return '<details style="margin:0 2px 10px"' + (H ? " open" : "") + ' ontoggle="if(this.open&&!REP.zistHist)repZistHistoria()"><summary class="csub" style="cursor:pointer;margin:0">História verzií</summary>' + telo + "</details>";
}
async function repZistZobrazVerziu(ver){
  try {
    const d = await b2bEdge("rep_register_nacitaj", { program: REP.program.id, druh: "zistenia", verzia: ver });
    REP.zistCitanie = { verzia: d.verzia, upravil: d.upravil, upravene: d.upravene, obsah: d.obsah || repZisteniaPrazdny() };
  } catch (e) { return repChyba(e, "Verziu registra sa nepodarilo načítať"); }
  repPrekresli();
}
async function repZistObnovVerziu(){
  const C = REP.zistCitanie, R = REP.registre.zistenia;
  if (!C || !confirm("Obnoviť verziu " + C.verzia + " ako novú verziu registra?\n\nTerajšia verzia ostane v histórii. ID vymazaných zistení sa znova nepoužijú.")) return;
  if (R.zmenene && !confirm("Register má neuložené zmeny — obnovou sa stratia. Pokračovať?")) return;
  const doc = JSON.parse(JSON.stringify(C.obsah));
  doc.dalsieCislo = Math.max(repZisteniaDalsieId(doc).dalsieCislo, repZisteniaDalsieId(R.obsah).dalsieCislo) - 1;
  R.obsah = doc; R.zmenene = true; REP.zistCitanie = null; REP.zistHist = null;
  await repZistUloz();
}

// ═══ 35. Hárky k bodom OPZ 5.8 / 5.9 / 5.11 (R11, ako šablóny Generátora 4.0) ═══
// 5.11 a 5.9 sa predvyplnia z cyklu (KPI, RAG s trendom, zistenia, kľúčové otázky ★
// s požadovaným rozhodnutím, červené hodnotenia); 5.8 je tabuľka akceptačných
// kritérií na ručné vyplnenie s výberom Á/N/Č. Znenie bodov OPZ sa nekopíruje.
function repOpzHarok(X, nadpis, podnadpis, hlavicka, riadky, sirky){
  const ws = X.utils.aoa_to_sheet([[nadpis], [podnadpis], hlavicka].concat(riadky)), n = hlavicka.length;
  if (ws.A1) ws.A1.s = { font: { bold: true, sz: 14 } };
  if (ws.A2) ws.A2.s = { font: { italic: true, color: { rgb: "595959" } } };
  hlavicka.forEach((_, c) => { const a = X.utils.encode_cell({ r: 2, c }); if (ws[a]) ws[a].s = REP_XLSX_HLAVA; });
  for (let rr = 3; rr < 3 + riadky.length; rr++) for (let c = 0; c < n; c++) { const a = X.utils.encode_cell({ r: rr, c }); if (ws[a] && ws[a].t === "s") ws[a].s = { alignment: { wrapText: true, vertical: "top" } }; }
  ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: n - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: n - 1 } }];
  ws["!cols"] = sirky.map(w => ({ wch: w }));
  ws["!margins"] = { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 };
  return ws;
}
function repOpzHarky(X, K){
  const Q = K.qa, m = K.model, us = K.usudok || {}, kde = (K.view.nazov || "program") + " · stav k " + repDMR(m.stavKuDnu);
  const zm = (K.zmenyRegistrov && K.zmenyRegistrov.zmeny) || [], zIss = d => zm.filter(z => z.reg === "issue" && z.druh === d).length;
  const trendIss = K.zmenyRegistrov ? "+" + (zIss("nove") + zIss("znovu")) + " nových / −" + zIss("uzavrete") + " uzavretých od minula" : "";
  const ragTr = k => { const t = Q.ragTrend && Q.ragTrend.riadky.find(x => x.kluc === k); return !t || t.zmena == null ? "" : t.zmena > 0 ? "zhoršenie" : t.zmena < 0 ? "zlepšenie" : "bez zmeny"; };
  const out = [];
  // 5.11 — analytický a manažérsky report o kvalite
  const a3 = [];
  for (const k of Q.kpi) a3.push([k.popis, k.prepis ? k.hodnota : +k.hodnota, k.kluc === "aktivne" ? trendIss : k.kluc === "oneskorene" && K.zmeny ? "+" + K.zmeny.novoOneskorene.length + " novo oneskorených" : "",
    k.prepis ? "vypočítané " + k.vypocitane + " — upravené úsudkom QA" + (((us.kpiPrepisy || {})[k.kluc] || {}).dovod ? ": " + us.kpiPrepisy[k.kluc].dovod : "") : k.sub || "", ""]);
  a3.push(["Postup programu", repXlsxPct(m.program.pct), "", m.program.metoda || "", ""]);
  for (const d of Q.rag) a3.push(["Hodnotenie RAG — " + d.nazov, d.farba ? REP_RAG[d.farba] : "—", ragTr(d.kluc), d.komentar || (d.navrh ? d.navrh.dovod : ""), ""]);
  const zis = Q.zistenia.filter(z => z.stav !== "zrusene"), uzav = zis.filter(z => z.stav === "uzavrete").length;
  a3.push(["Zistenia QA — otvorené", zis.length - uzav, "", "otvorené alebo v riešení", ""]);
  a3.push(["Plnenie odporúčaní QA", zis.length ? { t: "n", v: uzav / zis.length, z: "0 %" } : "", "", "uzavreté " + uzav + " z " + zis.length + " zistení", ""]);
  if (K.ct) a3.push(["Záväzky dodávateľov v nesúlade s plánom", K.ct.vNesulade, "", K.ct.pocty.CAKA_NA_TERMIN ? K.ct.pocty.CAKA_NA_TERMIN + " čaká na termín dodávateľa" : "", ""]);
  if (K.dep) a3.push(["Závislosti blokujúce míľnik", K.dep.kpi.blokujuce, "", "aktívnych " + K.dep.kpi.aktivne, ""]);
  out.push({ meno: "OPZ 5.11 Analytický report", ws: repOpzHarok(X, "Analytický a manažérsky report — kvalita projektu", "Bod 5.11 OPZ · súhrn o kvalite, rizikách, nápravných opatreniach a plnení odporúčaní QA · " + kde,
    ["Ukazovateľ / metrika", "Hodnota", "Trend", "Komentár", "Odporúčanie"], a3, [40, 12, 26, 60, 40]) });
  // 5.9 — podklad pre riadiaci výbor: kľúčové otázky ★ a červené hodnotenia
  const pohyb = new Map(((Q.pohyb || {}).riadky || []).map(p => [p.kluc, p]));
  const rozh = v => { const t = String(v || "").trim(); return /^(n|nie|no|-|—)$/i.test(t) ? "" : t; };
  const a2 = Q.kluceOtazky.map(z => { const p = pohyb.get(z.kluc);
    return [(z.id ? z.id + " — " : "") + String(z.popis || "").slice(0, 300), [REP_PRIORITA_TXT[z.prioritaKluc] || z.priorita || "", z.stav || "", z.termin ? "termín " + repDMR(z.termin) : z.terminText || "",
      z.eskalacia ? "eskalované na " + z.eskalacia : "", p && p.posledny ? "posledný záznam " + repDMR(p.posledny) : ""].filter(Boolean).join(" · "), "", z.riesenie || "", rozh(z.rozhodnutie)]; });
  for (const d of Q.rag.filter(d => d.farba === "cervena")) a2.push(["Hodnotenie " + d.nazov + ": červená", d.komentar || (d.navrh ? d.navrh.dovod : ""), "", "", ""]);
  out.push({ meno: "OPZ 5.9 Podklad RV", ws: repOpzHarok(X, "Podklad pre riadiaci výbor / manažment", "Bod 5.9 OPZ · rozhodovací podklad o stave kvality, rizikách a pripravenosti · " + kde,
    ["Téma na rozhodnutie", "Stav / kontext", "Alternatívy", "Odporúčanie QA", "Požadované rozhodnutie"], a2, [50, 44, 30, 40, 34]) });
  // 5.8 — akceptácia výstupu: kritériá dopĺňa QA, stĺpec „Splnené“ s výberom Á/N/Č
  out.push({ meno: "OPZ 5.8 Akceptácia", ws: repOpzHarok(X, "Podklad pre akceptáciu výstupu — kontrola kvality (QA)", "Bod 5.8 OPZ · vyhodnotenie akceptačných kritérií a pripravenosti na prevzatie · " + kde,
    ["Akceptačné kritérium", "Požiadavka / referencia", "Spôsob preukázania", "Splnené (Á/N/Č)", "Zistenie QA", "Odporúčanie"], [], [36, 30, 30, 12, 36, 36]),
    overenia: ['<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Splnené" error="Vyberte Á (áno), N (nie) alebo Č (čiastočne)." sqref="D4:D200"><formula1>"Á,N,Č"</formula1></dataValidation>'] });
  return out;
}

// ═══ 36. Ťahanie dlaždíc a pod-sekcie na snímke (R11, zvyšok GUI 4.0) ═══
// Dlaždice Prehľadu sa ťahajú v editore (HTML5 drag & drop, len desktop — na dotyk
// ostávajú šípky). Pod-sekcie = balíky v detaile oneskorenej oblasti; výber patrí
// cyklu (vyber.skrytePodsekcie[oblasť] = UID balíkov mimo výstupu) a layout ho už číta.
function repKpiTahZac(e, i){
  REP._kpiTah = i;
  if (e && e.dataTransfer) { e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", String(i)); } catch (_) { /* niektoré prehliadače */ } }
}
function repKpiTahPust(e, j){
  if (e && e.preventDefault) e.preventDefault();
  const i = REP._kpiTah; REP._kpiTah = null;
  if (i == null || i === j) return;
  const z = repKpiAktualne();
  if (i < 0 || i >= z.length || j < 0 || j >= z.length) return;
  const [x] = z.splice(i, 1); z.splice(j, 0, x);
  repKpiUloz(z);
}
function repPodsekcieHtml(K, kluc){
  if (String(kluc).indexOf("oneskorenie:") !== 0) return "";
  const sn = K.view.snimky.find(x => x.kluc === kluc);
  if (!sn || !sn.sekcie || !sn.sekcie.length) return "";
  const dk = sn.draha.kluc.replace(/[^A-Za-z0-9_.:-]/g, "");
  return '<div class="rep-podsek"><span class="csub" style="margin:0">Pod-sekcie: </span>' + sn.sekcie.map(x => '<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 0 0"><input type="checkbox"' +
    (x.zahrnuta ? " checked" : "") + ' onchange="repVyberPodsekciu(\'' + esc(dk) + "'," + (+x.uid) + ',this.checked)">' + esc(repSkratText(x.nazov, 40)) + (x.pocetPodPrahom ? ' <span class="csub" style="margin:0">(' + x.pocetPodPrahom + " pod prahom)</span>" : "") + "</label>").join("") + "</div>";
}
function repSkratText(t, n){ t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
function repVyberPodsekciu(drahaKluc, uid, zap){
  const vy = REP.cyklusObsah.vyber = REP.cyklusObsah.vyber || {}, sk = vy.skrytePodsekcie = vy.skrytePodsekcie || {};
  const a = new Set(sk[drahaKluc] || []);
  if (zap) a.delete(uid); else a.add(uid);
  if (a.size) sk[drahaKluc] = [...a]; else delete sk[drahaKluc];
  if (!Object.keys(sk).length) delete vy.skrytePodsekcie;
  repPrekresli();
}

// ═══ 37. Diagnostika (R12, NAVRH §26, č. 315) ═════════════════════════
// Prenos „Diagnostického pohľadu“ Generátora 4.0 (G:1674): ktorým termínom sa
// dá veriť a prečo. Skóre dôvery oblastí, anomálie konzistencie plánu,
// projekcia z tempa dokĺzania (body trendu) a QA signály z registrov a zmien.
// Experimentálne — interpretácia dát, nie hodnotenie: dve strany v QA balíku,
// do výstupu idú, len keď ich QA zapne (repSnimkaVolitelna).
const REP_DIAG = {
  body: { anomalia: 8, sklzMax: 30, poTermine: 20, qaMax: 24, qaAktivny: 4, qaKriticky: 6 },
  pasma: { vysoke: 75, stredne: 45 },
  anomalie: { vysokyPct: 85, dalekoDni: 90, nizkyPct: 40, blizkoDni: 30, okruhleDni: ["01", "15", "30", "31"] },
  klaster: { minAktivnych: 4, podiel: 0.4 } };
const REP_DIAG_SNIMKY = ["qa-diag-dovera", "qa-diag-signaly"];
const REP_DIAG_DRUHY = { "pct-termin": "% vs. termín", "nizky-postup": "nízky postup", "milnik-po-konci": "míľnik po konci", "chyba-faza": "chýba fáza",
  "okruhly-datum": "okrúhly dátum", "stoji": "stojí", "zaporna-rezerva": "záporná rezerva", "qa-kriticke": "kritické problémy", "qa-eskalovane": "eskalácie", "qa-klaster": "sústredenie",
  "ct-posun": "záväzok posunutý", "ct-po-termine": "záväzok po termíne", "ct-plan-neskor": "plán neskôr", "ct-chyba": "chýba v pláne",
  "ct-caka": "čaká na termín", "ct-bez-zavazku": "bez záväzku", "pohyb-oneskorene": "nové oneskorenie", "pohyb-regresia": "regresia" };
const REP_DIAG_ZAV = { 3: "vysoká", 2: "stredná", 1: "nízka" };
const REP_DIAG_FARBA = { vysoke: "green", stredne: "amber", nizke: "red" };
function repSnimkaVolitelna(kluc){ return REP_DIAG_SNIMKY.includes(kluc); }
// Tri tvary ako sklon() v appke (1 záväzok, 2–4 záväzky, 5+ záväzkov); b2b_report.js beží aj bez appky.
function repSklon(n, jeden, dva, viac){ return n === 1 ? jeden : n >= 2 && n <= 4 ? dva : viac; }
function repOkruhlyDatum(d){ return !!d && REP_DIAG.anomalie.okruhleDni.includes(String(d).slice(8, 10)); }
function repDiagPasmo(s){ return s == null ? null : s >= REP_DIAG.pasma.vysoke ? "vysoke" : s >= REP_DIAG.pasma.stredne ? "stredne" : "nizke"; }

// kontext: { qa, zmeny, trend, skryte } — všetko voliteľné; anomáliám stačí jeden plán.
function repDiagnostika(model, profil, kontext){
  const C = REP_DIAG, k = kontext || {}, fazy = profil.fazy || [], prva = fazy[0], posl = fazy[fazy.length - 1], stav = model.stavKuDnu;
  const skryte = new Set(k.skryte || []);
  const drahy = model.drahy.filter(d => !d.chyba && !skryte.has(d.kluc));
  const posledna = d => (posl && d.fazy[posl.kluc]) || null;
  const anomalie = [], signaly = [];
  const pridajA = (d, druh, zav, text) => anomalie.push({ kluc: d.kluc, oblast: d.kratky, druh, zav, text });
  const pridajS = (zdroj, druh, zav, text) => signaly.push({ zdroj, druh, zav, text });
  // 1) projekcia: priemerný krok poslednej fázy medzi bodmi trendu, o jeden cyklus dopredu
  const projekcia = {};
  if (k.trend && posl) for (const r of k.trend.riadky) {
    if (r.faza !== posl.kluc || r.hotove || !r.seria[r.seria.length - 1]) continue;
    const s = r.seria.filter(Boolean);
    if (s.length < 2) continue;
    const kroky = s.slice(1).map((v, i) => repDni(s[i], v));
    const tempo = Math.round(kroky.reduce((a, b) => a + b, 0) / kroky.length);
    const plan = s[s.length - 1];
    projekcia[r.kluc] = { plan, projekcia: tempo ? repPlusDni(plan, tempo) : plan, tempo, krokov: kroky.length };
  }
  // 2) anomálie konzistencie plánu; hotová posledná fáza termín neohrozuje (generátor ju nevynechával)
  for (const d of drahy) {
    const r = posledna(d), pd = r && r.datum;
    if (pd && !r.hotove) {
      const dni = repDni(stav, pd);
      if (d.pct >= C.anomalie.vysokyPct && dni > C.anomalie.dalekoDni) pridajA(d, "pct-termin", 3, "Postup " + d.pct + " %, ale " + posl.kluc + " až o " + dni + " dní (" + repDMR(pd) + ") — postup a termín si odporujú.");
      if (d.pct < C.anomalie.nizkyPct && dni >= 0 && dni < C.anomalie.blizkoDni)
        pridajA(d, "nizky-postup", 3, "Len " + d.pct + " % a " + posl.kluc + " " + (dni ? "o " + dni + " " + repSklon(dni, "deň", "dni", "dní") : "dnes") + " — termín je ohrozený.");
      if (repOkruhlyDatum(pd)) pridajA(d, "okruhly-datum", 1, posl.kluc + " má „okrúhly“ dátum " + repDMR(pd) + " — môže byť zástupný, nie naplánovaný termín.");
      // R13: rezervu vypočítal MS Project — záporná znamená, že termín sa podľa plánu nedá dodržať
      if (r.rezervaDni != null && r.rezervaDni < 0) pridajA(d, "zaporna-rezerva", 3, posl.kluc + " má v pláne zápornú rezervu " + repRezervaTxt(r.rezervaDni) + " dní — podľa MS Projectu sa termín nedá dodržať.");
    }
    if (pd && d.finish && pd > d.finish) pridajA(d, "milnik-po-konci", 2, posl.kluc + " (" + repDMR(pd) + ") je po konci oblasti (" + repDMR(d.finish) + ").");
    if (fazy.length >= 2 && pd && !(d.fazy[prva.kluc] && d.fazy[prva.kluc].datum)) pridajA(d, "chyba-faza", 2, "Má " + posl.kluc + " bez míľnika " + prva.kluc + " — chýba nadväznosť fáz.");
    if (d.pct === 0 && d.start && d.start < stav) pridajA(d, "stoji", 2, "Oblasť mala začať " + repDMR(d.start) + ", postup je 0 % — sklz alebo neaktualizovaný plán.");
  }
  // 3) QA signály — nezávislá vrstva: plán môže vyzerať dobre a registre hovoria inak.
  //    Oblasť problému určuje číselník oblastí (Q.postup), nie podreťazec názvu (N2).
  const Q = k.qa, qaOblasti = {};
  if (Q) {
    for (const p of Q.postup || []) if (p.kluc && p.problemy) qaOblasti[p.kluc] = p.problemy;
    if (Q.il) {
      const kr = Q.il.kriticke, es = Q.il.eskalovane;
      if (kr) pridajS("Issue Log", "qa-kriticke", 3, kr + " " + repSklon(kr, "kritický aktívny problém", "kritické aktívne problémy", "kritických aktívnych problémov") + " — riziko, ktoré harmonogram neukazuje.");
      if (es) pridajS("Issue Log", "qa-eskalovane", 2, es + " " + repSklon(es, "eskalovaný problém potrebuje", "eskalované problémy potrebujú", "eskalovaných problémov potrebuje") + " rozhodnutie nad rámec tímu.");
      const akt = (Q.issue || []).filter(z => z.aktivny && !(z.anotacia && z.anotacia.nezapocitat)), kat = new Map();
      for (const z of akt) { const t = String(z.kategoria || "").trim(); if (t) kat.set(t, (kat.get(t) || 0) + 1); }
      const top = [...kat].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      if (top && akt.length >= C.klaster.minAktivnych && top[1] >= Math.ceil(akt.length * C.klaster.podiel))
        pridajS("Issue Log", "qa-klaster", 2, "Problémy sa sústreďujú v kategórii „" + top[0] + "“ (" + top[1] + " z " + akt.length + ") — systémový, nie ojedinelý problém.");
    }
    const ct = Q.ct;
    if (ct) {
      // posun oproti baseline len pri nesplnených — splnený sľub už riziko nenesie
      const sB = ct.zavazky.filter(z => z.baseline && z.hlavny !== "SPLNENE"), pos = sB.filter(z => z.posunOprotiBaseline > 0).length;
      if (pos) pridajS("záväzky", "ct-posun", 3, pos + " z " + sB.length + " nesplnených záväzkov s baseline má termín po baseline — sľub sa už posunul.");
      const n = ct.pocty || {}, bez = (ct.planBezZavazku || []).length;
      if (n.PO_TERMINE) pridajS("záväzky", "ct-po-termine", 3, n.PO_TERMINE + " " + repSklon(n.PO_TERMINE, "záväzok je po termíne a nesplnený", "záväzky sú po termíne a nesplnené", "záväzkov je po termíne a nesplnených") + ".");
      if (n.PLAN_NESKOR) pridajS("záväzky", "ct-plan-neskor", 2, n.PLAN_NESKOR + " " + repSklon(n.PLAN_NESKOR, "míľnik má", "míľniky majú", "míľnikov má") + " v pláne termín neskôr než záväzok — plán nepodporuje sľub.");
      if (n.CHYBA_V_PLANE) pridajS("záväzky", "ct-chyba", 2, n.CHYBA_V_PLANE + " " + repSklon(n.CHYBA_V_PLANE, "záväzok nemá", "záväzky nemajú", "záväzkov nemá") + " míľnik v pláne — mimo master plánu.");
      if (n.CAKA_NA_TERMIN) pridajS("záväzky", "ct-caka", 1, n.CAKA_NA_TERMIN + " " + repSklon(n.CAKA_NA_TERMIN, "záväzok čaká", "záväzky čakajú", "záväzkov čaká") + " na termín dodávateľa.");
      if (bez) pridajS("záväzky", "ct-bez-zavazku", 1, bez + " " + repSklon(bez, "kód záväzku v pláne nemá", "kódy záväzku v pláne nemajú", "kódov záväzku v pláne nemá") + " záznam v trackeri — chýba zodpovednosť za termín.");
    }
  }
  // 4) pohyb od porovnávaného plánu (project log generátora): dokončené mínus zhoršené
  let pohyb = null;
  const Z = k.zmeny;
  if (Z) {
    pohyb = { od: Z.pred.stavKuDnu, dokoncene: Z.dokoncene.length, novoOneskorene: Z.novoOneskorene.length, regresie: Z.regresie.length,
      neskor: Z.sumar.posunute, skor: Z.sumar.uvolnene, saldo: Z.dokoncene.length - Z.novoOneskorene.length - Z.regresie.length };
    const no = Z.novoOneskorene.length, re = Z.regresie.length;
    if (no) pridajS("zmeny plánu", "pohyb-oneskorene", 3, no + " " + repSklon(no, "míľnik prešiel", "míľniky prešli", "míľnikov prešlo") + " do oneskorenia od " + repDMR(Z.pred.stavKuDnu) + " — situácia sa zhoršuje.");
    if (re) pridajS("zmeny plánu", "pohyb-regresia", 2, re + " " + repSklon(re, "položka klesla", "položky klesli", "položiek kleslo") + " v postupe od " + repDMR(Z.pred.stavKuDnu) + " — práca sa vracia.");
  }
  // 5) skóre dôvery: 100 bodov mínus zrážky; každá zrážka má viditeľný dôvod
  const B = C.body, anomPodla = new Map();
  for (const a of anomalie) anomPodla.set(a.kluc, (anomPodla.get(a.kluc) || []).concat([a]));
  const oblasti = drahy.map(d => {
    let skore = 100; const dovody = [];
    const zraz = (b, t) => { skore -= b; dovody.push("−" + b + " " + t); };
    for (const a of anomPodla.get(d.kluc) || []) zraz(a.zav * B.anomalia, REP_DIAG_DRUHY[a.druh]);
    const pj = projekcia[d.kluc];
    if (pj && pj.tempo > 0) zraz(Math.min(B.sklzMax, pj.tempo), "sklz " + pj.tempo + " d/cyklus");
    const r = posledna(d);
    if (r && r.oneskorene) zraz(B.poTermine, posl.kluc + " po termíne");
    const q = qaOblasti[d.kluc];
    if (q && q.spolu) zraz(Math.min(B.qaMax, q.spolu * B.qaAktivny + q.krit * B.qaKriticky), "QA: " + q.spolu + " " + repSklon(q.spolu, "aktívny", "aktívne", "aktívnych") + (q.krit ? " (" + q.krit + " krit.)" : ""));
    skore = Math.max(0, Math.min(100, Math.round(skore)));
    return { kluc: d.kluc, kratky: d.kratky, pct: d.pct, posledna: r ? r.datum : null, poslednaHotova: !!(r && r.hotove), projekcia: pj || null,
      qa: q || null, skore, pasmo: repDiagPasmo(skore), dovody };
  }).sort((a, b) => a.skore - b.skore || a.kratky.localeCompare(b.kratky));
  anomalie.sort((a, b) => b.zav - a.zav || a.oblast.localeCompare(b.oblast));
  signaly.sort((a, b) => b.zav - a.zav);                      // stabilné: poradie zdrojov ostáva
  const priemer = oblasti.length ? Math.round(oblasti.reduce((s, o) => s + o.skore, 0) / oblasti.length) : null;
  return { faza: posl ? posl.kluc : "", maTrend: !!k.trend, maQa: !!Q, oblasti, anomalie, signaly, projekcia, pohyb,
    sumar: { oblasti: oblasti.length, priemer, nizke: oblasti.filter(o => o.pasmo === "nizke").length, anomalie: anomalie.length,
      zavazne: anomalie.filter(a => a.zav >= 3).length, sklzy: oblasti.filter(o => o.projekcia && o.projekcia.tempo > 0).length,
      signaly: signaly.length, zavazneSignaly: signaly.filter(s => s.zav >= 3).length, saldo: pohyb ? pohyb.saldo : null } };
}

// Dve strany QA balíka v tvare qaTabulka (dlaždice + tabuľka): náhľad, PPTX,
// PDF aj HTML ich kreslia tým istým rozložením ako ostatné QA strany.
function repDiagSnimky(D, vybrane){
  const S = D.sumar, F = REP_DIAG_FARBA, kicker = "Diagnostika — experimentálne", zn = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
  const ak = (z, vsetky) => (z ? "red" : vsetky ? "amber" : "green");
  const zav = n => "závažné: " + n;
  const dlazdice = [
    { popis: "Priemerné skóre", hodnota: S.priemer == null ? "—" : String(S.priemer), sub: S.oblasti + " " + repSklon(S.oblasti, "oblasť", "oblasti", "oblastí"), akcent: F[repDiagPasmo(S.priemer)] || "textSec" },
    { popis: "Nízka dôvera", hodnota: String(S.nizke), sub: "pod " + REP_DIAG.pasma.stredne + " bodov", akcent: S.nizke ? "red" : "green" },
    { popis: "Anomálie plánu", hodnota: String(S.anomalie), sub: zav(S.zavazne), akcent: ak(S.zavazne, S.anomalie) },
    D.maTrend ? { popis: "Smeruje neskôr", hodnota: String(S.sklzy), sub: "projekcia z bodov trendu", akcent: S.sklzy ? "amber" : "green" }
      : { popis: "Projekcia", hodnota: "—", sub: "bez bodov trendu", akcent: "textSec" } ];
  if (D.pohyb) dlazdice.push({ popis: "Pohyb od " + repDM(D.pohyb.od), hodnota: zn(D.pohyb.saldo),
    sub: "dokončené " + D.pohyb.dokoncene + " · horšie " + (D.pohyb.novoOneskorene + D.pohyb.regresie), akcent: D.pohyb.saldo > 0 ? "green" : D.pohyb.saldo < 0 ? "red" : "amber" });
  const proj = o => (!o.projekcia || !o.projekcia.tempo ? "—" : repDMR(o.projekcia.projekcia) + " (" + zn(o.projekcia.tempo) + " d)");
  const dovera = { kluc: "qa-diag-dovera", typ: "qaTabulka", nazov: "QA: diagnostika — skóre dôvery", zahrnuta: vybrane("qa-diag-dovera"),
    kicker, nadpis: "Skóre dôvery oblastí", sumar: dlazdice,
    diag: { sumar: S, maTrend: D.maTrend, najnizsie: D.oblasti.slice(0, 3).map(o => ({ kratky: o.kratky, skore: o.skore })) },
    tabulka: { stlpce: [{ n: "Oblasť", w: 0.15 }, { n: "Skóre", w: 0.07 }, { n: "%", w: 0.07 }, { n: D.faza || "Posledná fáza", w: 0.11 }, { n: "Projekcia", w: 0.15 }, { n: "Dôvody zrážok", w: 0.45 }],
      riadky: D.oblasti.map(o => ({ b: [o.kratky, String(o.skore), o.pct + " %", o.posledna ? (o.poslednaHotova ? "✓ " : "") + repDMR(o.posledna) : "—", proj(o), o.dovody.join(" · ") || "bez zrážok"],
        farby: { 1: F[o.pasmo], 4: o.projekcia && o.projekcia.tempo > 0 ? "red" : o.projekcia && o.projekcia.tempo < 0 ? "green" : null } })),
      prazdne: "Žiadna oblasť na hodnotenie." } };
  const vsetky = D.anomalie.map(a => ({ zdroj: "plán", zav: a.zav, druh: a.druh, oblast: a.oblast, text: a.text }))
    .concat(D.signaly.map(s => ({ zdroj: s.zdroj, zav: s.zav, druh: s.druh, oblast: "", text: s.text }))).sort((a, b) => b.zav - a.zav);
  const zdroje = ["plán"].concat([...new Set(D.signaly.map(s => s.zdroj))]);
  const signaly = { kluc: "qa-diag-signaly", typ: "qaTabulka", nazov: "QA: diagnostika — anomálie a signály", zahrnuta: vybrane("qa-diag-signaly"),
    kicker, nadpis: "Anomálie plánu a QA signály",
    sumar: [{ popis: "Anomálie plánu", hodnota: String(S.anomalie), sub: zav(S.zavazne), akcent: ak(S.zavazne, S.anomalie) },
      { popis: "QA signály", hodnota: String(S.signaly), sub: zav(S.zavazneSignaly), akcent: ak(S.zavazneSignaly, S.signaly) },
      { popis: "Zdroje", hodnota: String(zdroje.length), sub: zdroje.join(", "), akcent: "blue" }],
    tabulka: { stlpce: [{ n: "Zdroj", w: 0.1 }, { n: "Závažnosť", w: 0.09 }, { n: "Druh", w: 0.14 }, { n: "Oblasť", w: 0.12 }, { n: "Popis", w: 0.55 }],
      riadky: vsetky.map(x => ({ b: [x.zdroj, REP_DIAG_ZAV[x.zav], REP_DIAG_DRUHY[x.druh] || x.druh, x.oblast || "—", x.text], farby: { 1: x.zav >= 3 ? "red" : x.zav === 2 ? "amber" : null } })),
      prazdne: "Žiadna anomália ani signál — plán a registre sú v súlade." } };
  return [dovera, signaly];
}

// Karta v kroku Úsudok QA: súhrn a jedno zapnutie oboch strán.
function repDiagKartaHtml(K){
  const s = ((K.view && K.view.snimky) || []).find(x => x.kluc === "qa-diag-dovera");
  if (!s || !s.diag) return "";
  const S = s.diag.sumar, zap = K.view.snimky.some(x => repSnimkaVolitelna(x.kluc) && x.zahrnuta);
  const kon = REP.cyklus && REP.cyklus.stav === "koncept" && !REP.verziaSnimka;
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>🔬 Diagnostika (experimentálne)</b><div class="csub" style="margin:2px 0 6px">Ktorým termínom sa dá veriť a prečo. ' +
    "Skóre dôvery oblasti je 100 bodov mínus zrážky za anomálie plánu, sklz z bodov trendu, oneskorenú poslednú fázu a aktívne problémy z Issue Logu — každá zrážka má v tabuľke dôvod. " +
    "Je to interpretácia dát, nie hodnotenie: dve strany idú do QA reportu, len keď ich zapnete.</div>" +
    "<div>Priemerné skóre <b>" + (S.priemer == null ? "—" : S.priemer) + "</b> · nízka dôvera <b>" + S.nizke + "</b> · anomálie plánu <b>" + S.anomalie + "</b> · QA signály <b>" + S.signaly + "</b>" +
    (s.diag.najnizsie.length ? " · najnižšie: " + s.diag.najnizsie.map(o => esc(o.kratky) + " " + o.skore).join(", ") : "") +
    (s.diag.maTrend ? "" : ' <span class="csub" style="margin:0">(projekcia potrebuje body trendu)</span>') + "</div>" +
    '<label style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox"' + (zap ? " checked" : "") + (kon ? "" : " disabled") +
    ' onchange="repDiagZapni(this.checked)"> Pridať diagnostiku do QA reportu</label></div>';
}
function repDiagZapni(zap){
  const v = REP.cyklusObsah.vyber = REP.cyklusObsah.vyber || {};
  v.snimky = v.snimky || {};
  for (const k of REP_DIAG_SNIMKY) { if (zap) v.snimky[k] = true; else delete v.snimky[k]; }
  repPrekresli();
}
// ═══ 45. Šablóna reportu „analytický projekt“ (R15, č. 351) ═══════
// Druhý typ reportu popri programovej roadmape: projekt, ktorý zbiera dátové
// požiadavky, overuje na nich hypotézy a odovzdáva výstupy po krokoch schvaľovania.
// Plán takého projektu nemáva míľniky, takže roadmapa by bola prázdna. Typ je
// všeobecný; ako šablónu volá tím (názov v reporte a v súboroch), je ÚDAJ profilu
// (profil.sablona.nazov) — v kóde žiadny klient ani projekt nie je (D12).
// Reťaz ostáva: import → repAnModel → repAnSnimky (view) → REP_LAYOUTY → zapisovače.
const REP_SABLONY = { standard: "Programová roadmapa", analyticky: "Analytický projekt — požiadavky, hypotézy, výstupy po krokoch" };
function repAnJe(P){ return !!(P && P.sablona && P.sablona.typ === "analyticky"); }
function repSablonaNazov(P){ return (P && P.sablona && String(P.sablona.nazov || "").trim()) || ""; }
// Druhy vstupov, ktoré program ponúka: register projektu a človekodni expertov len šablóne, ktorá ich číta
// (alebo keď už nahratý je) — ostatným programom by bol riadok navyše.
function repDruhyVstupov(){
  const an = repAnJe(REP.profil) || repAnJe(REP.profilNavrh);
  return Object.keys(REP_DRUHY).filter(d => d !== "zistenia" && ((d !== "register" && d !== "md") || an || !!repPosledny(d)));
}

// ── Import registra projektu: hárky podľa názvu, stĺpce podľa hlavičky ──
const REP_AN_HARKY = {
  rozdiel: { harok: ["rozdiel"], stlpce: { id: ["dp", "id", "kod"], popis: ["popis", "nazov", "poziadavka"] } },
  poziadavky: { harok: ["poziadav"], stlpce: { id: ["dp", "id", "kod"], popis: ["popis", "nazov", "poziadavka"], priorita: ["priorita"], vlna: ["vlna"],
    terminPotvrdeny: ["termin potvrdeny"], termin: ["termin navrh", "termin"], stav: ["stav"], dovernost: ["dovernost"], podoba: ["podoba dat", "podoba"] } },
  hypotezy: { harok: ["hypotez"], stlpce: { id: ["id", "kod"], nazov: ["nazov", "hypoteza"], stav: ["stav"], skupina: ["skupina", "oblast"], priorita: ["priorita gr", "priorita"], dp: ["dp", "datove poziadavky", "poziadavky"] } },
  rizika: { harok: ["rizik"], stlpce: { id: ["id", "kod"], popis: ["popis", "riziko", "nazov"], p: ["p", "pravdepodobnost"], d: ["d", "dopad"], opatrenie: ["opatrenie"], vlastnik: ["vlastnik"], stav: ["stav"] } },
  body: { harok: ["otvoren", "blokac"], stlpce: { id: ["id", "kod"], otazka: ["otazka", "popis", "bod", "nazov"], kto: ["rozhodovatel", "zodpovedny", "vlastnik"], termin: ["termin"], stav: ["stav"] } } };
const REP_AN_HARKY_NAZOV = { poziadavky: "požiadavky", hypotezy: "hypotézy", rizika: "riziká", body: "otvorené body" };
function repAnHlava(h){ return repNorm(h).replace(/_/g, " ").replace(/\s+/g, " ").trim(); }
// Stĺpce hárku: najprv presná zhoda názvu, potom začiatok — a každý stĺpec len raz.
function repAnStlpce(riadok, def){
  const hl = riadok.map(repAnHlava), mapa = {}, pouzite = new Set();
  for (const presne of [true, false]) for (const k of Object.keys(def.stlpce)) {
    if (mapa[k] != null) continue;
    for (const kand of def.stlpce[k]) {
      const i = hl.findIndex((h, j) => !pouzite.has(j) && h && (presne ? h === kand : h.indexOf(kand) === 0));
      if (i >= 0) { mapa[k] = i; pouzite.add(i); break; }
    }
  }
  return mapa;
}
function repAnStupen(v){
  const s = repNorm(v);
  if (!s) return "";
  if (s === "v" || s === "h" || s === "3" || s.indexOf("vysok") === 0 || s.indexOf("high") === 0) return "V";
  if (s === "s" || s === "m" || s === "2" || s.indexOf("stred") === 0 || s.indexOf("med") === 0) return "S";
  if (s === "n" || s === "l" || s === "1" || s.indexOf("nizk") === 0 || s.indexOf("low") === 0) return "N";
  return "";
}
function repAnRegisterZXlsx(X, data){
  const wb = X.read(data, { type: data instanceof ArrayBuffer ? "array" : "buffer", cellDates: false });
  const out = { poziadavky: [], hypotezy: [], rizika: [], body: [], prehlad: {}, protokol: { harky: {}, preskoceneHarky: [], riadky: 0, duplicitneId: [], prazdnyStav: 0, bezHlavicky: [] } };
  const txt = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
  const videne = {};
  for (const m of wb.SheetNames) {
    const nm = repAnHlava(m);
    const R = X.utils.sheet_to_json(wb.Sheets[m], { header: 1, raw: true, defval: "", blankrows: false });
    if (nm.indexOf("prehlad") >= 0) {
      for (const r of R) {
        const k = repAnHlava(r[0]), c = Number(String(r[1]).replace(",", "."));
        if (!k || !Number.isFinite(c) || c <= 0) continue;
        if (k.indexOf("hranica") >= 0) out.prehlad.mdHranica = c;
        else if (k.indexOf("limit") >= 0) out.prehlad.mdLimit = c;
      }
      continue;
    }
    const druh = Object.keys(REP_AN_HARKY).find(k => REP_AN_HARKY[k].harok.some(h => nm.indexOf(h) >= 0));
    if (!druh) { if (R.length) out.protokol.preskoceneHarky.push(m); continue; }
    const def = REP_AN_HARKY[druh];
    let hi = -1, mapa = null;
    R.slice(0, 10).forEach((r, i) => { const mp = repAnStlpce(r.map(String), def); if (mp.id != null && (!mapa || Object.keys(mp).length > Object.keys(mapa).length)) { mapa = mp; hi = i; } });
    if (!mapa || Object.keys(mapa).length < 2) { if (R.length) out.protokol.bezHlavicky.push(m); continue; }
    const B = (r, k) => (mapa[k] == null ? "" : r[mapa[k]]);
    const ciel = druh === "rozdiel" ? "poziadavky" : druh;
    let n = 0;
    for (const r of R.slice(hi + 1)) {
      const id = txt(B(r, "id")).toUpperCase();
      if (!id) continue;
      const kluc = ciel + "|" + id;
      if (videne[kluc]) { out.protokol.duplicitneId.push(id); continue; }
      videne[kluc] = true; n++;
      if (ciel === "poziadavky") {
        const t = repDatumZBunky(B(r, "terminPotvrdeny")).datum || repDatumZBunky(B(r, "termin")).datum;
        out.poziadavky.push({ id, popis: txt(B(r, "popis")), priorita: txt(B(r, "priorita")), vlna: txt(B(r, "vlna")), termin: t || null, stav: txt(B(r, "stav")),
          dovernost: txt(B(r, "dovernost")), podoba: txt(B(r, "podoba")), mimo: druh === "rozdiel" });
      } else if (ciel === "hypotezy") {
        out.hypotezy.push({ id, nazov: txt(B(r, "nazov")), stav: txt(B(r, "stav")), skupina: txt(B(r, "skupina")), priorita: txt(B(r, "priorita")), dp: repTokeny(B(r, "dp")).map(x => x.toUpperCase()) });
      } else if (ciel === "rizika") {
        const x = { id, popis: txt(B(r, "popis")), p: repAnStupen(B(r, "p")), d: repAnStupen(B(r, "d")), opatrenie: txt(B(r, "opatrenie")), vlastnik: txt(B(r, "vlastnik")), stav: txt(B(r, "stav")) };
        if (!x.stav) out.protokol.prazdnyStav++;
        out.rizika.push(x);
      } else {
        const d = repDatumZBunky(B(r, "termin"));
        const x = { id, otazka: txt(B(r, "otazka")), kto: txt(B(r, "kto")), termin: d.datum || null, terminText: d.datum ? "" : txt(d.text), stav: txt(B(r, "stav")), druh: nm.indexOf("blokac") >= 0 ? "Blokácia" : "Otvorený bod" };
        if (!x.stav) out.protokol.prazdnyStav++;
        out.body.push(x);
      }
    }
    out.protokol.harky[ciel] = (out.protokol.harky[ciel] || 0) + n;
    out.protokol.riadky += n;
  }
  return out;
}
function repAnProtokolText(p){
  p = p || {};
  const k = Object.keys(REP_AN_HARKY_NAZOV).filter(d => (p.harky || {})[d]).map(d => p.harky[d] + " " + REP_AN_HARKY_NAZOV[d]);
  if (!k.length) k.push("žiadny rozpoznaný hárok");
  if ((p.duplicitneId || []).length) k.push(p.duplicitneId.length + " duplicitných ID");
  if (p.prazdnyStav) k.push(p.prazdnyStav + "× prázdny stav (číta sa ako otvorené)");
  if ((p.bezHlavicky || []).length) k.push("bez hlavičky: " + p.bezHlavicky.join(", "));
  return k.join(" · ");
}
// Register projektu spozná appka podľa hárkov: požiadavky + (hypotézy alebo riziká).
function repAnJeRegister(mena){
  const n = mena.map(repAnHlava), ma = h => n.some(x => x.indexOf(h) >= 0);
  return ma("poziadav") && (ma("hypotez") || ma("rizik"));
}

// ── Človekodni expertov: Excel „mesiac × výstup/oblasť × expert“ ──
// Jeden hárok: hlavička Mesiac · Výstup / oblasť · stĺpec na experta · … spolu; pod ňou
// bloky mesiacov (názov mesiaca v prvom stĺpci, zlúčený cez riadky oblastí; rok z rozsahu
// „(12.11.-30.11.2026)“ alebo zo susedných blokov). Nad hlavičkou môže byť riadok s plánom
// MD na experta, za expertmi stĺpec s plánom MD na oblasť. Súčtové riadky a stĺpce sa
// nečítajú — súčty si report ráta sám. Mená expertov ani oblastí kód nepozná (D12).
const REP_MD_MESIACE = ["január", "február", "marec", "apríl", "máj", "jún", "júl", "august", "september", "október", "november", "december"];
function repMdCislo(v){
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const c = Number(String(v == null ? "" : v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(c) ? c : 0;
}
function repMdMesiacText(kluc){ return kluc ? REP_MD_MESIACE[+kluc.slice(5, 7) - 1] + " " + kluc.slice(0, 4) : ""; }
// Doplní bloky bez roka: od bloku s rokom na obe strany (mesiace idú za sebou), bez
// jediného roka od kotvy (začiatok plánu) — prvý blok je mesiac najbližší ku kotve.
function repMdRoky(bloky, kotva){
  let i0 = bloky.findIndex(b => b.rok);
  if (i0 < 0) {
    if (!kotva || !bloky.length) return bloky;
    const kr = +kotva.slice(0, 4), km = +kotva.slice(5, 7), b = bloky[0];
    b.rok = [kr - 1, kr, kr + 1].sort((x, y) => Math.abs(x * 12 + b.m - kr * 12 - km) - Math.abs(y * 12 + b.m - kr * 12 - km))[0];
    i0 = 0;
  }
  for (let i = i0 + 1; i < bloky.length; i++) if (!bloky[i].rok) bloky[i].rok = bloky[i - 1].rok + (bloky[i].m <= bloky[i - 1].m ? 1 : 0);
  for (let i = i0 - 1; i >= 0; i--) if (!bloky[i].rok) bloky[i].rok = bloky[i + 1].rok - (bloky[i].m >= bloky[i + 1].m ? 1 : 0);
  return bloky;
}
function repMdZRiadkov(R){
  const txt = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim();
  const jeSpolu = n => /(^|[^a-z])(spolu|celkom|sucet)([^a-z]|$)/.test(n);
  let hi = -1, iO = -1, iM = -1;
  for (let i = 0; i < Math.min(R.length, 25) && hi < 0; i++) {
    const n = (R[i] || []).map(repNorm), o = n.findIndex(x => x.indexOf("oblast") >= 0 || x.indexOf("vystup") === 0);
    if (o < 0) continue;
    const m = n.findIndex((x, j) => j < o && x.indexOf("mesiac") === 0);
    if (m < 0 && o === 0) continue;
    hi = i; iO = o; iM = m >= 0 ? m : o - 1;
  }
  if (hi < 0) return null;
  const H = R[hi].map(txt), stlpce = [];
  for (let j = iO + 1; j < H.length; j++) { if (!H[j] || jeSpolu(repNorm(H[j]))) break; stlpce.push(j); }
  if (!stlpce.length) return null;
  const iPlan = H.findIndex((h, j) => j > stlpce[stlpce.length - 1] && repNorm(h).indexOf("plan") >= 0);
  // plán MD na experta: posledný riadok nad hlavičkou, ktorý má číslo aspoň pri polovici expertov
  let planE = null;
  for (let i = hi - 1; i >= 0 && !planE; i--) { const c = stlpce.map(j => (typeof (R[i] || [])[j] === "number" ? R[i][j] : null)); if (c.filter(x => x != null && x > 0).length * 2 >= stlpce.length) planE = c; }
  const experti = stlpce.map((j, k) => ({ nazov: H[j], plan: planE && planE[k] > 0 ? planE[k] : null }));
  const oblasti = [], podla = new Map(), bloky = [];
  let cur = null, preskocene = 0;
  for (const r of R.slice(hi + 1)) {
    const mc = txt(r[iM]);
    if (mc) {
      const n = repNorm(mc), mi = REP_AN_MESIACE.findIndex(m => n.indexOf(m) === 0);
      if (mi >= 0) {
        const rok = /(20[0-9][0-9])/.exec(mc), roz = /\(([^)]*)\)/.exec(mc);
        cur = { m: mi + 1, rok: rok ? +rok[1] : null, popis: roz ? roz[1].trim().slice(0, 40) : "", hodnoty: new Map() }; bloky.push(cur);
      } else if (jeSpolu(n)) { cur = null; continue; }
    }
    const nazov = txt(r[iO]);
    if (!cur || !nazov) continue;
    const nn = repNorm(nazov);
    if (jeSpolu(nn)) continue;
    let o = podla.get(nn);
    if (o == null) { o = oblasti.length; podla.set(nn, o); oblasti.push({ nazov, plan: null }); }
    if (iPlan >= 0 && oblasti[o].plan == null && typeof r[iPlan] === "number" && r[iPlan] > 0) oblasti[o].plan = r[iPlan];
    const v = stlpce.map(j => repMdCislo(r[j]));
    if (v.some(x => x < 0)) { preskocene++; continue; }
    if (!v.some(Boolean)) continue;
    const uz = cur.hodnoty.get(o);
    cur.hodnoty.set(o, uz ? uz.map((x, k) => x + v[k]) : v);
  }
  if (!bloky.length) return null;
  const bezRoka = bloky.filter(b => !b.rok).length;
  repMdRoky(bloky, null);
  const mesiace = bloky.map(b => ({ m: b.m, rok: b.rok, popis: b.popis, riadky: [...b.hodnoty.entries()].sort((a, c) => a[0] - c[0]) }));
  const md = Math.round(100 * mesiace.reduce((s, b) => s + b.riadky.reduce((t, x) => t + x[1].reduce((u, y) => u + y, 0), 0), 0)) / 100;
  const kl = b => (b.rok ? b.rok + "-" + String(b.m).padStart(2, "0") : null), kluce = mesiace.map(kl).filter(Boolean).sort();
  return { experti, oblasti, mesiace,
    protokol: { experti: experti.length, oblasti: oblasti.length, mesiace: mesiace.length, md, plan: Math.round(100 * experti.reduce((s, e) => s + (e.plan || 0), 0)) / 100, planOblasti: Math.round(100 * oblasti.reduce((s, o) => s + (o.plan || 0), 0)) / 100, od: kluce[0] || null, do: kluce[kluce.length - 1] || null, bezRoka, zaporne: preskocene } };
}
// Prvý hárok zošita, ktorý má tvar tabuľky človekodní; null = súbor ním nie je.
function repMdZZosita(X, wb){
  for (const m of wb.SheetNames.slice(0, 12)) {
    const r = repMdZRiadkov(X.utils.sheet_to_json(wb.Sheets[m], { header: 1, raw: true, defval: "", blankrows: true }));
    if (r && r.protokol.md > 0) return r;
  }
  return null;
}
function repMdZXlsx(X, data){ return repMdZZosita(X, X.read(data, { type: data instanceof ArrayBuffer ? "array" : "buffer", cellDates: false })); }
function repMdProtokolText(p){
  p = p || {};
  const k = [(p.mesiace || 0) + " mesiacov" + (p.od && p.do ? " (" + repMdMesiacText(p.od) + " – " + repMdMesiacText(p.do) + ")" : ""), (p.experti || 0) + " expertov", (p.oblasti || 0) + " oblastí", repAnCislo(p.md || 0) + " MD" + (p.planOblasti || p.plan ? " z plánu " + repAnCislo(p.planOblasti || p.plan) : "")];
  if (p.plan && p.planOblasti && p.plan !== p.planOblasti) k.push("plán expertov " + repAnCislo(p.plan) + " MD ≠ plán oblastí " + repAnCislo(p.planOblasti) + " MD");
  if (p.bezRoka) k.push(p.bezRoka + "× mesiac bez roka (doplnený z poradia)");
  if (p.zaporne) k.push(p.zaporne + " riadkov so zápornou hodnotou vynechaných");
  return k.join(" · ");
}
// Výťah na zobrazenie: plán a jeden hárok na mesiac.
function repMdHarky(obsah){
  const E = obsah.experti || [], O = obsah.oblasti || [], c = x => (x ? repAnCislo(x) : ""), s = v => v.reduce((a, b) => a + b, 0);
  const H = [{ nazov: "Plán (" + O.length + " oblastí)", stlpce: ["Výstup / oblasť", "Plán MD"], riadky: O.map(o => [o.nazov, c(o.plan)]).concat(E.map(e => ["Expert: " + e.nazov, c(e.plan)])) }];
  for (const b of obsah.mesiace || []) H.push({ nazov: REP_MESIACE[b.m - 1] + (b.rok ? " " + b.rok : "") + " (" + c(s(b.riadky.map(r => s(r[1])))) + " MD)", stlpce: ["Výstup / oblasť"].concat(E.map(e => e.nazov), ["Spolu"]),
    riadky: b.riadky.map(r => [(O[r[0]] || {}).nazov || ""].concat(r[1].map(c), [c(s(r[1]))])) });
  return H;
}
function repAnMdVolby(vstupId, mesiac){ const d = vstupId && REP.plany[vstupId]; return d && d.mesiace ? { data: d, mesiac: mesiac || null } : null; }
// Matica mesiaca: riadky = oblasti, ktorým sa experti v mesiaci venovali, stĺpce = experti.
// Mesiac = voľba z Úsudku, inak posledný mesiac súboru, ktorý nie je po stave ku dňu.
// Kumulatív („od začiatku“) = mesiace súboru po vybraný mesiac vrátane.
function repAnExperti(md, stav, zac, volba){
  if (!md || !(md.mesiace || []).length || !(md.experti || []).length) return null;
  const r2 = x => Math.round(x * 100) / 100, sum = v => v.reduce((a, b) => a + b, 0), nE = md.experti.length;
  const M = repMdRoky(md.mesiace.map(b => Object.assign({}, b)), zac || stav).filter(b => b.rok).map(b => ({ kluc: b.rok + "-" + String(b.m).padStart(2, "0"), b })).sort((a, b) => (a.kluc < b.kluc ? -1 : a.kluc > b.kluc ? 1 : 0));
  if (!M.length) return null;
  const doStavu = M.filter(x => x.kluc <= String(stav).slice(0, 7)), predvoleny = (doStavu[doStavu.length - 1] || M[0]).kluc, V = M.find(x => x.kluc === volba) || M.find(x => x.kluc === predvoleny);
  const kumE = new Array(nE).fill(0), kumO = new Map(), mesE = new Array(nE).fill(0);
  for (const x of M) { if (x.kluc > V.kluc) break; for (const [o, v] of x.b.riadky) { kumO.set(o, (kumO.get(o) || 0) + sum(v)); v.forEach((h, j) => { if (j < nE) kumE[j] += h; }); } }
  const riadky = V.b.riadky.filter(([, v]) => sum(v) > 0).map(([o, v]) => { v.forEach((h, j) => { if (j < nE) mesE[j] += h; });
    return { oblast: (md.oblasti[o] || {}).nazov || "", hodnoty: md.experti.map((e, j) => r2(v[j] || 0)), spolu: r2(sum(v)), kum: r2(kumO.get(o) || 0), plan: (md.oblasti[o] || {}).plan || null }; });
  const planE = sum(md.experti.map(e => e.plan || 0)), planO = sum((md.oblasti || []).map(o => o.plan || 0));
  // plán spolu = súčet oblastí (rozpočet výstupov), bez neho súčet expertov; riadok Plán na strane sčíta expertov
  return { mesiac: V.kluc, predvoleny, popis: V.b.popis || "", riadky, spolu: r2(sum(mesE)), kum: r2(sum(kumE)), plan: r2(planO || planE) || null, planExperti: r2(planE) || null, planOblasti: r2(planO) || null,
    experti: md.experti.map((e, j) => ({ nazov: e.nazov, plan: e.plan || null, mesiac: r2(mesE[j]), kum: r2(kumE[j]) })),
    mesiace: M.map(x => ({ mesiac: x.kluc, md: r2(sum(x.b.riadky.map(r => sum(r[1])))) })) };
}

// ── Model: plán (stav, termíny) × register (atribúty, väzby) ─────
// „KÓD | text“ alebo „KÓD: text“ na začiatku názvu úlohy.
function repAnKod(nazov){
  const s = String(nazov || "").trim(), m = s.match(/^([A-Za-z]{1,4}-?[0-9]{1,3}[a-z]?)\s*[|:]\s*(.*)$/);
  return m ? { kod: m[1].toUpperCase(), text: m[2].trim() } : { kod: "", text: s };
}
const REP_AN_MESIACE = ["januar", "februar", "marec", "april", "maj", "jun", "jul", "august", "september", "oktober", "november", "december"];
function repAnModel(plan, profil, reg, stav, cerpanie, mdVolby){
  const vsetky = plan.ulohy.filter(u => u.uroven >= 1 && String(u.nazov || "").trim())
    .map(u => ({ uid: u.uid, nazov: String(u.nazov).trim(), uroven: u.uroven, pct: u.pct || 0, s: String(u.start || "").slice(0, 10), f: String(u.finish || "").slice(0, 10) }));
  const prazdne = vsetky.filter(u => u.nazov.charAt(0) === "<");
  const U = vsetky.filter(u => u.nazov.charAt(0) !== "<");
  const ZAC = String((plan.projekt && plan.projekt.start) || "").slice(0, 10) || U.map(u => u.s).filter(Boolean).sort()[0] || "";
  const deti = new Map(), rodic = new Map(), zas = [];
  for (const u of U) {
    while (zas.length && zas[zas.length - 1].uroven >= u.uroven) zas.pop();
    const r = zas[zas.length - 1] || null;
    rodic.set(u, r);
    if (r) { if (!deti.has(r)) deti.set(r, []); deti.get(r).push(u); }
    zas.push(u);
  }
  const D = u => deti.get(u) || [];
  const listy = u => (D(u).length ? D(u).flatMap(listy) : [u]);
  // úloha bez termínu: plánovač ju nechal na začiatku projektu s nulovým trvaním
  const nenapl = u => !(u.pct > 0) && !!ZAC && u.s === ZAC && u.f === ZAC;
  const poT = u => u.pct < 100 && !!u.f && u.f < stav && !nenapl(u);

  // dátové požiadavky: stav z plánu, termín a atribúty z registra
  const regP = new Map(); for (const r of (reg && reg.poziadavky) || []) regP.set(r.id, r);
  const predpony = {}; for (const id of regP.keys()) { const p = id.replace(/[0-9]+[A-Z]?$/, ""); if (p) predpony[p] = (predpony[p] || 0) + 1; }
  const pred = Object.keys(predpony).sort((a, b) => predpony[b] - predpony[a])[0] || "";
  const jeP = u => { if (D(u).length) return false; const k = repAnKod(u.nazov).kod; return !!k && (regP.has(k) || (!!pred && k.indexOf(pred) === 0)); };
  const prijataStav = s => { const n = repNorm(s); return n.indexOf("prijat") === 0 || n.indexOf("dodan") === 0 || n.indexOf("komplet") === 0 || n.indexOf("hotov") === 0; };
  const skup = [], skupPodla = new Map();
  const skupina = (kluc, nazov, uloha) => { if (!skupPodla.has(kluc)) { const g = { nazov, uid: uloha ? uloha.uid : null, polozky: [] }; skupPodla.set(kluc, g); skup.push(g); } return skupPodla.get(kluc); };
  const vPlane = new Set();
  for (const u of U) if (jeP(u)) {
    const k = repAnKod(u.nazov), x = regP.get(k.kod), r = rodic.get(u);
    vPlane.add(k.kod);
    skupina(r || "bez", r ? r.nazov : "Požiadavky", r).polozky.push({ id: k.kod, popis: k.text || (x ? x.popis : ""), prijata: u.pct >= 100 || !!(x && prijataStav(x.stav)), termin: x ? x.termin : null,
      dovernost: x ? x.dovernost : "", podoba: x ? x.podoba : "", vRegistri: !!x && !x.mimo, vPlane: true });
  }
  const lenReg = [...regP.values()].filter(r => !vPlane.has(r.id) && !r.mimo);
  for (const r of lenReg) skupina(vPlane.size ? "len-register" : "vlna:" + r.vlna, vPlane.size ? "Len v registri (v pláne chýba)" : (r.vlna ? "Vlna " + r.vlna : "Požiadavky"), null)
    .polozky.push({ id: r.id, popis: r.popis, prijata: prijataStav(r.stav), termin: r.termin, dovernost: r.dovernost, podoba: r.podoba, vRegistri: true, vPlane: false });
  for (const g of skup) {
    const poc = {}; for (const p of g.polozky) if (p.termin) poc[p.termin] = (poc[p.termin] || 0) + 1;
    g.termin = Object.keys(poc).sort((a, b) => poc[b] - poc[a] || (a < b ? -1 : 1))[0] || null;
    for (const p of g.polozky) { if (!p.termin) p.termin = g.termin; p.po = !p.prijata && !!p.termin && p.termin < stav; }
    g.spolu = g.polozky.length; g.prijate = g.polozky.filter(p => p.prijata).length; g.po = g.polozky.filter(p => p.po).length;
  }
  const DP = skup.flatMap(g => g.polozky), dpPodla = new Map(DP.map(d => [d.id, d]));

  // hypotézy: pripravená = všetky dátové požiadavky, na ktorých stojí, sú prijaté
  const HYP = ((reg && reg.hypotezy) || []).map(r => {
    const dp = r.dp || [], prij = dp.filter(d => (dpPodla.get(d) || {}).prijata), s = repNorm(r.stav), seg = r.id.split("-");
    const overena = s.indexOf("potvrden") === 0 || s.indexOf("vyvraten") === 0 || s.indexOf("overen") === 0;
    return { id: r.id, nazov: r.nazov, oblast: seg.length >= 3 ? seg[1] : (r.skupina || "—"), priorita: r.priorita, dp, prijate: prij.length, chyba: dp.filter(d => !prij.includes(d)),
      nezname: dp.filter(d => !dpPodla.has(d)), overena, pripravena: !overena && dp.length > 0 && prij.length === dp.length, ciastocne: !overena && prij.length > 0 && prij.length < dp.length };
  });
  for (const d of DP) d.hypotez = HYP.filter(h => h.dp.includes(d.id)).length;

  // riziká a otvorené body; prázdny stav sa číta ako otvorený
  const zavrete = s => { const n = repNorm(s); return ["uzavret", "zrusen", "vyries", "rozhodnut", "closed", "done"].some(k => n.indexOf(k) === 0); };
  const RIZ = ((reg && reg.rizika) || []).filter(r => !zavrete(r.stav));
  const vaha = r => ({ V: 3, S: 2, N: 1 }[r.p] || 0) * 10 + ({ V: 3, S: 2, N: 1 }[r.d] || 0);
  RIZ.sort((a, b) => vaha(b) - vaha(a));
  // slovný termín: „ihneď“ a „N. týždeň“ sa rátajú od začiatku plánu
  const terminBodu = b => {
    if (b.termin) return b.termin;
    const t = repNorm(b.terminText);
    if (!t || !ZAC) return null;
    if (t.indexOf("ihned") === 0 || t.indexOf("okamzit") === 0) return ZAC;
    const m = t.match(/([0-9]{1,2})\. ?tyzd/);
    return m ? repPlusDni(ZAC, 7 * (+m[1]) - 1) : null;
  };
  const BODY = ((reg && reg.body) || []).filter(b => !zavrete(b.stav)).map(b => { const t = terminBodu(b); return { id: b.id, druh: b.druh, otazka: b.otazka, kto: b.kto, termin: b.termin ? repDMR(b.termin) : (b.terminText || "—"), po: !!t && t < stav }; });
  BODY.sort((a, b) => (b.po ? 1 : 0) - (a.po ? 1 : 0));

  // matica výstupov: súrodenci, ktorých kroky (podúlohy) sa opakujú pod rovnakým názvom
  const bunka = c => (!c ? null : { stav: c.pct >= 100 ? "hotove" : nenapl(c) ? "bez" : c.pct > 0 ? "prebieha" : "plan", pct: c.pct, f: c.f, jedenDen: c.s === c.f, po: poT(c) });
  const kandidati = new Map();
  for (const u of U) { const d = D(u); if (d.length >= 2 && d.every(c => !D(c).length) && !d.some(jeP)) { const r = rodic.get(u); if (r) { if (!kandidati.has(r)) kandidati.set(r, []); kandidati.get(r).push(u); } } }
  const matice = [], vMatici = new Set();
  for (const [r, riad] of kandidati) {
    if (riad.length < 2) continue;
    const poc = new Map(), por = [], meno = {};
    for (const v of riad) for (const c of D(v)) { const n = repNorm(c.nazov); if (!poc.has(n)) { poc.set(n, new Set()); por.push(n); meno[n] = c.nazov; } poc.get(n).add(v); }
    const kroky = por.filter(n => poc.get(n).size >= Math.max(2, Math.ceil(riad.length / 2)));
    if (kroky.length < 2 || kroky.length > 8) continue;
    const riadky = riad.filter(v => D(v).some(c => kroky.includes(repNorm(c.nazov)))).map(v => {
      const k = repAnKod(v.nazov); vMatici.add(v);
      return { uid: v.uid, kod: k.kod, nazov: k.kod ? k.text : v.nazov, cely: v.nazov, pct: v.pct, f: v.f, nenapl: nenapl(v), po: !nenapl(v) && listy(v).some(poT),
        kroky: kroky.map(n => bunka(D(v).find(c => repNorm(c.nazov) === n) || null)) };
    });
    matice.push({ uid: r.uid, nazov: r.nazov, kroky: kroky.map(n => meno[n]), riadky });
  }
  const VYST = matice.flatMap(m => m.riadky);

  // pravidelné dodávky: podúlohy „spoločný názov - obdobie“
  const serie = [], vSerii = new Set();
  for (const u of U) {
    const d = D(u);
    if (d.length < 2 || vMatici.has(u) || d.some(c => D(c).length) || d.some(jeP)) continue;
    const cast = d.map(c => { const i = c.nazov.lastIndexOf(" - "); return i > 0 ? [c.nazov.slice(0, i).trim(), c.nazov.slice(i + 3).trim()] : null; });
    if (cast.some(x => !x) || new Set(cast.map(x => repNorm(x[0]))).size !== 1) continue;
    const k = repAnKod(u.nazov); vSerii.add(u);
    serie.push({ uid: u.uid, kod: k.kod, nazov: k.kod ? k.text : u.nazov, cely: u.nazov, pct: u.pct, body: d.map((c, i) => ({ popis: cast[i][1], f: c.f, hot: c.pct >= 100, po: poT(c), nenapl: nenapl(c) })) });
  }

  // čerpanie človekodní z hodín Pracovného výkazu (snímka v úsudku cyklu)
  const nast = profil.an || {}, hodDen = +nast.hodinDen > 0 ? +nast.hodinDen : 8;
  // Súbor človekodní expertov má prednosť pred hodinami z Pracovného výkazu: čerpanie = mesiace súboru po vybraný mesiac.
  const exp = repAnExperti(mdVolby && mdVolby.data, stav, ZAC, mdVolby && mdVolby.mesiac);
  const mdLimit = +nast.mdLimit || (reg && +reg.prehlad.mdLimit) || (exp && exp.plan) || 0, mdHranica = +nast.mdHranica || (reg && +reg.prehlad.mdHranica) || 0;
  const md1 = h => Math.round(10 * h / hodDen) / 10;
  const mesiace = cerpanie && cerpanie.mesiace ? Object.keys(cerpanie.mesiace).sort().map(m => ({ mesiac: m, hodiny: +cerpanie.mesiace[m] || 0, md: md1(+cerpanie.mesiace[m] || 0) })) : null;
  const hodSpolu = mesiace ? mesiace.reduce((s, m) => s + m.hodiny, 0) : null;
  const cerp = exp ? { zdroj: "md", nacitane: null, doDna: null, mesiace: exp.mesiace.filter(m => m.mesiac <= exp.mesiac).map(m => ({ mesiac: m.mesiac, hodiny: null, md: m.md })), hodiny: null, md: exp.kum, mdLimit, mdHranica, hodDen, experti: exp }
    : { nacitane: mesiace ? (cerpanie.nacitane || null) : null, doDna: mesiace ? (cerpanie.doDna || null) : null, mesiace: mesiace || [], hodiny: hodSpolu, md: mesiace ? md1(hodSpolu) : null, mdLimit, mdHranica, hodDen };

  // harmonogram prehľadu: skupiny a oblasti profilu, s číslami požiadaviek a bodmi dodávok
  const podlaUid = new Map(U.map(u => [u.uid, u])), skupUid = new Map(skup.filter(g => g.uid != null).map(g => [g.uid, g])), serieUid = new Map(serie.map(s => [s.uid, s]));
  const gantt = [];
  for (const s of profil.skupiny || []) {
    const ob = (profil.oblasti || []).filter(o => o.skupina === s.kluc && o.zobrazit !== false).map(o => ({ o, u: podlaUid.get((o.uids || [])[0]) })).filter(x => x.u);
    if (!ob.length) continue;
    gantt.push({ skupina: s.nazov });
    for (const { o, u } of ob) {
      const g = skupUid.get(u.uid), se = serieUid.get(u.uid), nazov = o.nazov || u.nazov;
      if (g) gantt.push({ nazov, pct: g.spolu ? Math.round(100 * g.prijate / g.spolu) : 0, s: u.s, f: g.termin || u.f, po: g.po > 0, pozn: g.prijate + " / " + g.spolu + (g.termin ? "" : " · termín v registri chýba") });
      else if (se && se.body.some(b => !b.nenapl)) gantt.push({ nazov, pct: u.pct, body: se.body.filter(b => !b.nenapl).map(b => ({ d: b.f, hot: b.hot, po: b.po })) });
      else if (nenapl(u)) gantt.push({ nazov, pct: 0, nenapl: true });
      else gantt.push({ nazov, pct: u.pct, s: u.s, f: u.f, po: listy(u).some(poT) });
    }
  }
  const konce = U.filter(u => !nenapl(u) && u.f).map(u => u.f).concat(skup.map(g => g.termin).filter(Boolean)).sort();
  const mesKoniec = d => { const m = new Date(repMs(d)); return new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0)).toISOString().slice(0, 10); };
  const osOd = (ZAC || stav).slice(0, 8) + "01";
  let osDo = mesKoniec(repMax(konce[konce.length - 1] || stav, stav));
  if (repDni(osOd, osDo) > 730) osDo = repPlusDni(osOd, 730);

  // najbližšie týždne: nehotové úlohy s termínom; požiadavky zhrnuté po skupinách
  const kde = u => { for (let r = rodic.get(u); r; r = rodic.get(r)) { const k = repAnKod(r.nazov).kod; if (k) return k; } return ""; };
  const najblizsie = U.filter(u => !D(u).length && u.pct < 100 && !nenapl(u) && !jeP(u) && !!u.f && repDni(stav, u.f) <= 28)
    .map(u => ({ datum: u.f, dni: repDni(stav, u.f), co: u.nazov, kde: kde(u), pct: u.pct }))
    .concat(skup.filter(g => g.termin && g.prijate < g.spolu && repDni(stav, g.termin) <= 28).map(g => ({ datum: g.termin, dni: repDni(stav, g.termin), co: g.nazov + ": " + (g.spolu - g.prijate) + " neprijatých požiadaviek", kde: "", pct: Math.round(100 * g.prijate / g.spolu) })))
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));

  // nesúlady plánu a registra — report ich zviditeľní, neopravuje
  const kontroly = [], K = (nalez, vPlane2, vReg, dosledok) => kontroly.push({ nalez, plan: vPlane2, register: vReg, dosledok });
  if (!reg) K("Register projektu", "—", "v cykle nie je vybraný", "Report nemá strany požiadaviek, hypotéz, rizík ani otvorených bodov.");
  else {
    const lenPlan = DP.filter(d => !d.vRegistri).map(d => d.id);
    if (lenPlan.length || lenReg.length) K("Počet dátových požiadaviek", vPlane.size + " úloh" + (lenPlan.length ? " (mimo registra: " + lenPlan.slice(0, 8).join(", ") + ")" : ""),
      [...regP.values()].filter(r => !r.mimo).length + " riadkov" + (lenReg.length ? " (mimo plánu: " + lenReg.slice(0, 8).map(r => r.id).join(", ") + ")" : ""), "Report počíta " + DP.length + " požiadaviek — zjednoťte plán a register.");
    const bezStavu = [...regP.values()].filter(r => !r.stav).length;
    if (vPlane.size && bezStavu) K("Stav dátových požiadaviek", DP.filter(d => d.vPlane && d.prijata).length + " úloh na 100 %", bezStavu + " riadkov bez stavu", "Report berie stav z plánu; register ho nepotvrdzuje.");
    const bezTerminu = skup.filter(g => !g.termin && g.prijate < g.spolu);
    if (bezTerminu.length) K("Termíny požiadaviek", "—", "bez termínu: " + bezTerminu.map(g => g.nazov).join(", "), "Bez termínu sa požiadavka nikdy neukáže ako oneskorená.");
    const nezname = [...new Set(HYP.flatMap(h => h.nezname))];
    if (nezname.length) K("Hypotézy odkazujú na neznáme požiadavky", "—", nezname.slice(0, 10).join(", "), "Takú hypotézu report nikdy neoznačí ako pripravenú.");
    if (reg.protokol && reg.protokol.prazdnyStav) K("Stavy v registri", "—", reg.protokol.prazdnyStav + " rizík a otvorených bodov bez stavu", "Prázdny stav sa číta ako otvorený.");
  }
  const bezT = VYST.filter(v => v.nenapl);
  if (bezT.length) K("Výstupy bez termínov", bezT.length + " z " + VYST.length + " má všetky úlohy na začiatku projektu (" + repDM(ZAC) + ")", "—", "Koniec projektu ani kritická cesta sa nedajú spoľahlivo vyhodnotiť.");
  if (!plan.ulohy.some(u => u.milnik)) K("Míľniky", "plán nemá ani jeden", "—", "Kroky výstupov sa čítajú podľa názvu úloh.");
  if (prazdne.length) K("Prázdna úloha", prazdne.length + "× úloha bez mena („" + prazdne[0].nazov + "“)", "—", "Report ju vynecháva; v pláne ju treba zmazať.");
  if (exp && exp.planExperti && exp.planOblasti && exp.planExperti !== exp.planOblasti) K("Plán človekodní", "—", "súbor človekodní: experti " + repAnCislo(exp.planExperti) + " MD, oblasti " + repAnCislo(exp.planOblasti) + " MD",
    "Súčty plánu v súbore nesedia; limit čerpania berie " + (+nast.mdLimit || (reg && +reg.prehlad.mdLimit) ? "hodnotu z profilu alebo registra" : "súčet oblastí") + ".");
  if (cerp.md == null) K("Čerpanie človekodní", "plán nenesie prácu ani náklady", mdLimit ? "limit " + mdLimit + " MD" : "—", "Strana čerpania je bez skutočnosti, kým sa nenahrá súbor Človekodni expertov alebo sa v Úsudku nenačítajú hodiny z Pracovného výkazu.");

  const dodPo = serie.flatMap(s => s.body.filter(b => b.po).map(b => ({ nazov: (s.kod || s.nazov) + " · " + b.popis, f: b.f })));
  const pocty = { dp: DP.length, dpPrijate: DP.filter(d => d.prijata).length, dpPo: DP.filter(d => d.po).length,
    hyp: HYP.length, hypOverene: HYP.filter(h => h.overena).length, hypPripravene: HYP.filter(h => h.pripravena).length, hypCiastocne: HYP.filter(h => h.ciastocne).length,
    vyst: VYST.length, vystAkcept: VYST.filter(v => v.pct >= 100).length, vystNenapl: bezT.length, vystPo: VYST.filter(v => v.po).length,
    riz: RIZ.length, rizVV: RIZ.filter(r => r.p === "V" && r.d === "V").length, body: BODY.length, bodyPo: BODY.filter(b => b.po).length, dodavkyPo: dodPo.length };
  pocty.hypBezDat = pocty.hyp - pocty.hypOverene - pocty.hypPripravene - pocty.hypCiastocne;
  // úlohy pre porovnanie cyklov (zdržania po UID) — tie isté pravidlá termínu ako zvyšok modelu
  const ulohy = U.map(u => ({ uid: u.uid, nazov: u.nazov, pct: u.pct, s: u.s, f: u.f, list: !D(u).length, nenapl: nenapl(u), po: poT(u), kde: kde(u), dp: jeP(u) }));
  return { stav, zaciatok: ZAC, maRegister: !!reg, pocetUloh: U.length, skupiny: skup, poziadavky: DP, hypotezy: HYP, rizika: RIZ, body: BODY, matice, serie, cerpanie: cerp, gantt, os: { od: osOd, do: osDo }, najblizsie, kontroly, dodavkyPo: dodPo, pocty, ulohy };
}

// Automatický text súhrnu — len čísla modelu; ručný alebo AI text má prednosť.
function repAnNaratiV(an, model){
  const p = an.pocty, v = [];
  v.push("K " + repDMR(an.stav) + " je postup podľa plánu " + model.program.pct + " %.");
  if (p.dp) v.push("Z " + p.dp + " dátových požiadaviek je prijatých " + p.dpPrijate + (p.dpPo ? " a " + p.dpPo + " je po termíne." : "; žiadna nie je po termíne."));
  if (p.hyp) v.push("Z " + p.hyp + " hypotéz je overených " + p.hypOverene + ", pripravených na overenie " + p.hypPripravene + " a čiastočne pokrytých dátami " + p.hypCiastocne + ".");
  if (p.vyst) v.push("Akceptovaných výstupov je " + p.vystAkcept + " z " + p.vyst + (p.vystNenapl ? "; " + p.vystNenapl + " zatiaľ nemá v pláne termíny." : "."));
  if (p.body) v.push("Na rozhodnutie čaká " + p.body + " otvorených bodov" + (p.bodyPo ? ", z toho " + p.bodyPo + " po termíne." : "."));
  const c = an.cerpanie;
  if (c.md != null) v.push("Vyčerpaných je " + repAnCislo(c.md) + " MD" + (c.mdLimit ? " z limitu " + c.mdLimit + " MD." : "."));
  if (an.zmeny) v.push(repAnZmenyVeta(an.zmeny));
  return v.join(" ");
}
function repAnCislo(x){ return String(Math.round(x * 10) / 10).replace(".", ","); }

// View: snímky šablóny (balík „roadmapa“ — tie isté tlačidlá exportu a výber strán).
function repAnSnimky(an, model, kontext, vybrane){
  const us = (kontext.cyklus || {}).usudok || {}, p = an.pocty, c = an.cerpanie, S = [];
  const zdrojPlan = "MS Project · " + an.pocetUloh + " úloh", zdroj = "Zdroj: " + zdrojPlan + (an.maRegister ? " · register projektu" : "");
  const kpiMd = { typ: "cerpanie", popis: "Čerpanie MD", hodnota: (c.md == null ? "—" : repAnCislo(c.md)) + (c.mdLimit ? " / " + c.mdLimit : ""), pct: c.md != null && c.mdLimit ? Math.min(100, Math.round(100 * c.md / c.mdLimit)) : null,
    sub: c.md == null ? "hodiny z výkazu nie sú načítané" : c.experti ? "človekodni expertov do konca mesiaca " + repMdMesiacText(c.experti.mesiac) : "z Pracovného výkazu do " + repDM(c.doDna || an.stav), akcent: c.md == null ? "textSec" : c.mdLimit && c.md > c.mdLimit ? "red" : c.mdHranica && c.md >= c.mdHranica ? "amber" : "green" };
  const kpi = [{ typ: "postup", popis: "Postup podľa plánu", hodnota: model.program.pct + " %", pct: model.program.pct, sub: String(model.program.metoda).split(" (")[0] }];
  if (p.dp) kpi.push({ typ: "dp", popis: "Dátové požiadavky prijaté", hodnota: p.dpPrijate + " / " + p.dp, sub: p.dpPo + " po termíne", akcent: p.dpPo ? "red" : "green" });
  if (p.hyp) kpi.push({ typ: "hyp", popis: "Hypotézy overené", hodnota: p.hypOverene + " / " + p.hyp, sub: p.hypPripravene + " pripravených na overenie", akcent: "textSec" });
  if (p.vyst) kpi.push({ typ: "vyst", popis: "Výstupy akceptované", hodnota: p.vystAkcept + " / " + p.vyst, sub: p.vystNenapl ? p.vystNenapl + " bez termínov v pláne" : "všetky majú termíny", akcent: p.vystNenapl ? "amber" : "green" });
  if (an.maRegister) kpi.push({ typ: "riz", popis: "Riziká vysoké × vysoké", hodnota: String(p.rizVV), sub: "z " + p.riz + " otvorených", akcent: p.rizVV ? "red" : "green" },
    { typ: "body", popis: "Otvorené rozhodnutia", hodnota: String(p.body), sub: p.bodyPo + " po termíne", akcent: p.bodyPo ? "amber" : "green" });
  else kpi.push(kpiMd);
  S.push({ kluc: "prehlad", typ: "anPrehlad", nazov: "Prehľad a harmonogram", zahrnuta: vybrane("prehlad"), kpi: kpi.slice(0, 6), gantt: an.gantt, os: an.os, zdroj });

  const pozornost = [];
  for (const g of an.skupiny) if (g.po) pozornost.push({ kratky: "Dáta: " + g.nazov, dovod: g.po + " z " + g.spolu + " po termíne " + repDM(g.termin), zavaznost: "vysoka" });
  if (p.hyp && !p.hypPripravene && p.hypOverene < p.hyp) pozornost.push({ kratky: "Hypotézy", dovod: "žiadna nie je pripravená na overenie", zavaznost: p.dpPo ? "vysoka" : "stredna" });
  if (p.vystNenapl) pozornost.push({ kratky: "Výstupy bez termínov", dovod: p.vystNenapl + " z " + p.vyst + " nie je naplánovaných", zavaznost: "vysoka" });
  for (const v of an.matice.flatMap(m => m.riadky).filter(v => v.po)) pozornost.push({ kratky: v.kod || v.nazov, dovod: "krok po termíne, " + v.pct + " % hotové", zavaznost: "vysoka" });
  for (const d of an.dodavkyPo) pozornost.push({ kratky: d.nazov, dovod: "termín " + repDM(d.f) + " uplynul", zavaznost: "stredna" });
  if (p.bodyPo) pozornost.push({ kratky: "Rozhodnutia", dovod: p.bodyPo + " po termíne, " + p.body + " otvorených", zavaznost: "stredna" });
  if (p.rizVV) pozornost.push({ kratky: "Riziká", dovod: p.rizVV + " s vysokou pravdepodobnosťou aj dopadom", zavaznost: "stredna" });
  if (c.md == null) pozornost.push({ kratky: "Čerpanie MD", dovod: "skutočnosť nie je načítaná" + (c.mdLimit ? ", limit " + c.mdLimit + " MD" : ""), zavaznost: "stredna" });
  else if (c.mdHranica && c.md >= c.mdHranica) pozornost.push({ kratky: "Čerpanie MD", dovod: repAnCislo(c.md) + " MD, hranica " + c.mdHranica + (c.mdLimit ? ", limit " + c.mdLimit : ""), zavaznost: c.mdLimit && c.md > c.mdLimit ? "vysoka" : "stredna" });
  for (const x of repAnZmenyPozornost(an.zmeny)) pozornost.push(x);
  pozornost.sort((a, b) => (a.zavaznost === b.zavaznost ? 0 : a.zavaznost === "vysoka" ? -1 : 1));
  const rucny = us.naratiV && us.naratiV.text;
  const kpiEx = [kpi[0]].concat(kpi.filter(k => ["dp", "hyp", "vyst"].includes(k.typ)), [kpiMd]).filter((k, i, a) => a.indexOf(k) === i).slice(0, 5);
  S.push({ kluc: "exec", typ: "exec", nazov: "Exekutívny súhrn", zahrnuta: vybrane("exec"), kpi: kpiEx, naratiV: rucny ? us.naratiV.text : repAnNaratiV(an, model), naratiVZdroj: rucny ? (us.naratiV.zdroj || "rucne") : "auto",
    metoda: "Stav úloh a termíny z plánu; atribúty a väzby z registra projektu.", pozornost, prazdne: "Nič nevyžaduje pozornosť.", zdroj: zdroj + " · stav " + repDMR(an.stav) });

  for (const z of repAnZmenySnimky(an, vybrane)) S.push(z);

  an.matice.forEach((m, i) => S.push({ kluc: "an-matica" + (i ? "-" + (i + 1) : ""), typ: "anMatica", nazov: m.nazov, zahrnuta: vybrane("an-matica" + (i ? "-" + (i + 1) : "")), matica: m, zdroj: "Zdroj: " + zdrojPlan + " · kroky podľa názvu úloh" }));
  if (p.dp) S.push({ kluc: "an-poziadavky", typ: "anPoziadavky", nazov: "Dátové požiadavky", zahrnuta: vybrane("an-poziadavky"), zdroj: "Zdroj: stav z plánu · termíny, dôvernosť a väzby z registra",
    skupiny: an.skupiny.map(g => ({ nazov: g.nazov, spolu: g.spolu, prijate: g.prijate, po: g.po, termin: g.termin })),
    meskaju: an.poziadavky.filter(d => d.po).sort((a, b) => b.hypotez - a.hypotez).map(d => ({ id: d.id, popis: d.popis, podoba: d.podoba, dovernost: d.dovernost, termin: d.termin, hypotez: d.hypotez, vRegistri: d.vRegistri })) });
  if (p.hyp) {
    const obl = [...new Set(an.hypotezy.map(h => h.oblast))].map(o => { const hs = an.hypotezy.filter(h => h.oblast === o);
      return { oblast: o, spolu: hs.length, overene: hs.filter(h => h.overena).length, pripravene: hs.filter(h => h.pripravena).length, ciastocne: hs.filter(h => h.ciastocne).length }; });
    S.push({ kluc: "an-hypotezy", typ: "anHypotezy", nazov: "Hypotézy", zahrnuta: vybrane("an-hypotezy"), zdroj: "Zdroj: register (hypotézy a ich dátové požiadavky) · prijaté dáta z plánu", pocty: p, oblasti: obl,
      najblizsie: an.hypotezy.filter(h => !h.overena && h.prijate > 0).sort((a, b) => b.prijate / b.dp.length - a.prijate / a.dp.length || a.dp.length - b.dp.length)
        .map(h => ({ id: h.id, nazov: h.nazov, prijate: h.prijate, spolu: h.dp.length, chyba: h.chyba.join(", "), pripravena: h.pripravena })) });
  }
  if (p.riz) S.push({ kluc: "an-rizika", typ: "anRizika", nazov: "Riziká", zahrnuta: vybrane("an-rizika"), zdroj: "Zdroj: register · " + p.riz + " otvorených rizík",
    rizika: an.rizika.map(r => ({ id: r.id, p: r.p, d: r.d, popis: r.popis, opatrenie: r.opatrenie, vlastnik: r.vlastnik })) });
  if (p.body) S.push({ kluc: "an-body", typ: "anTabulka", nazov: "Otvorené body", zahrnuta: vybrane("an-body"), kicker: "Rozhodnutia", nadpis: "Otvorené body a blokácie, ktoré čakajú na rozhodnutie", pt: 9,
    zdroj: "Zdroj: register · " + p.body + " otvorených, " + p.bodyPo + " po termíne · slovné termíny počítané od začiatku plánu (" + repDM(an.zaciatok) + ")",
    tab: { stlpce: [{ n: "ID", w: 0.07 }, { n: "Druh", w: 0.09 }, { n: "Otázka / rozhodnutie", w: 0.47 }, { n: "Rozhoduje", w: 0.2 }, { n: "Termín", w: 0.17 }],
      riadky: an.body.map(b => ({ b: [b.id, b.druh, b.otazka, b.kto, b.termin + (b.po ? " · po termíne" : "")], farby: b.po ? { 4: "red" } : {} })) } });
  if (c.md != null || c.mdLimit || an.serie.length) {
    // Obdobie dodávky = mesiac (a rok, keď ho názov nesie). Bez roka sa hodiny priradia podľa mesiaca.
    const obdKluc = popis => { const n = repNorm(popis), i = REP_AN_MESIACE.findIndex(m => n.indexOf(m) === 0), r = /(20[0-9][0-9])/.exec(n); return i < 0 ? null : { m: i + 1, rok: r ? +r[1] : null }; };
    const mesiacPodla = popis => { const k = obdKluc(popis); return !k ? null : c.mesiace.find(x => +x.mesiac.slice(5, 7) === k.m && (!k.rok || +x.mesiac.slice(0, 4) === k.rok)) || null; };
    const serie = an.serie.slice(0, 2), obd = [];
    for (const s of serie) for (const b of s.body) if (!obd.includes(b.popis)) obd.push(b.popis);
    // Série nezačínajú tým istým obdobím — tabuľka ide v čase, nie v poradí, v akom obdobia prišli (kumulatív by inak klamal).
    if (obd.every(o => { const k = obdKluc(o); return k && k.rok; })) obd.sort((a, b) => { const x = obdKluc(a), y = obdKluc(b); return x.rok * 12 + x.m - (y.rok * 12 + y.m); });
    const pouzite = new Set();
    let kum = 0;
    const riadky = obd.map(o => { const m = mesiacPodla(o); if (m) { pouzite.add(m.mesiac); kum += m.md; }
      return { obdobie: o, body: serie.map(s => { const b = s.body.find(x => x.popis === o); return b ? { f: b.f, hot: b.hot, po: b.po, nenapl: b.nenapl } : null; }), md: m ? m.md : null, kum: m ? Math.round(kum * 10) / 10 : null }; });
    const ine = c.mesiace.filter(m => !pouzite.has(m.mesiac));
    const tabM = serie.length ? null : c.mesiace.map((m, i) => ({ obdobie: REP_MESIACE[+m.mesiac.slice(5, 7) - 1] + " " + m.mesiac.slice(0, 4), body: [], md: m.md, kum: Math.round(10 * c.mesiace.slice(0, i + 1).reduce((s, x) => s + x.md, 0)) / 10 }));
    S.push({ kluc: "an-cerpanie", typ: "anCerpanie", nazov: "Čerpanie MD", zahrnuta: vybrane("an-cerpanie"), cerpanie: { md: c.md, mdLimit: c.mdLimit, mdHranica: c.mdHranica, hodDen: c.hodDen, doDna: c.doDna },
      serie: serie.map(s => (s.kod ? s.kod + " · " : "") + s.nazov), riadky: tabM || riadky, mimo: serie.length && ine.length && !c.experti ? Math.round(10 * ine.reduce((s, m) => s + m.md, 0)) / 10 : null,
      experti: c.experti ? { mesiac: c.experti.mesiac, popis: c.experti.popis, stlpce: c.experti.experti, riadky: c.experti.riadky, spolu: c.experti.spolu, kum: c.experti.kum, plan: c.experti.plan, planExperti: c.experti.planExperti } : null,
      zdroj: "Zdroj: " + (c.experti ? "súbor Človekodni expertov · od začiatku = mesiace súboru do " + repMdMesiacText(c.experti.mesiac) : c.md != null ? "hodiny z Pracovného výkazu projektu (" + c.hodDen + " h = 1 MD)" : "limit z registra") + (serie.length ? " · termíny dodávok z plánu" : "") });
  }
  S.push({ kluc: "najblizsie", typ: "anNajblizsie", nazov: "Najbližšie týždne", zahrnuta: vybrane("najblizsie"), polozky: an.najblizsie, zdroj: "Zdroj: " + zdrojPlan + " · nehotové úlohy; požiadavky zhrnuté po skupinách" });
  if (an.kontroly.length) S.push({ kluc: "an-kontrola", typ: "anTabulka", nazov: "Kontrola dát", zahrnuta: vybrane("an-kontrola"), kicker: "Príloha · kontrola dát", nadpis: "Nesúlady medzi harmonogramom a registrom", pt: 10, zdroj: "Zdroj: porovnanie plánu a registra projektu",
    tab: { stlpce: [{ n: "Nález", w: 0.22 }, { n: "Harmonogram", w: 0.25 }, { n: "Register", w: 0.25 }, { n: "Dôsledok pre report", w: 0.28 }], riadky: an.kontroly.map(k => ({ b: [k.nalez, k.plan, k.register, k.dosledok] })) } });
  return S;
}

// ── Layouty šablóny (tie isté primitíva; náhľad = PowerPoint = PDF) ──
function repAnStrana(T, view, kicker, nadpis, zdroj){
  const A = repPrvky(T), y = repHlavicka(A, T, kicker, nadpis, "Stav ku dňu " + repDMR(view.stavKuDnu));
  if (zdroj) A.text(REP_L, 7.1, REP_CW, 0.18, repSkrat(zdroj, REP_CW, 7.5, false, T.font), { pt: 7.5, italic: true, color: T.textTer, align: "r" });
  return { A, y };
}
// Matica človekodní mesiaca: oblasť | expert… | spolu. Hlavička s menami
// expertov sa láme; riadok Spolu za mesiac ide na stranu, kde tabuľka končí.
// Vráti index prvého nenakresleného riadku.
function repAnExpertiTab(A, T, y, maxY, E, od){
  const nE = E.stlpce.length, wS = 0.075, wE = Math.min(0.09, 0.47 / Math.max(nE, 1)), wO = 1 - nE * wE - wS, W = REP_CW;
  const sirky = [wO].concat(E.stlpce.map(() => wE), [wS]).map(x => x * W), pt = 9, ptH = 7.5, lh = pt * 1.2 / 72, lhH = ptH * 1.2 / 72, pad = 0.05;
  const c = x => (x ? repAnCislo(x) : "");
  const hl = ["Výstup / oblasť"].concat(E.stlpce.map(e => e.nazov), ["Spolu"]).map((t, j) => repZalom(t, sirky[j] - 0.1, ptH, true, T.font, 4));
  const hH = Math.max(...hl.map(b => b.length)) * lhH + 2 * pad;
  A.rect(REP_L, y, W, hH, { fill: T.tableHead });
  let cx = REP_L;
  hl.forEach((b, j) => { A.text(cx + 0.05, y + pad, sirky[j] - 0.1, hH - 2 * pad, b, { pt: ptH, bold: true, color: T.tableHeadText, align: j ? "c" : "l", valign: "m" }); cx += sirky[j]; });
  y += hH;
  const riadok = (bunky, h, volby) => {
    if (volby.fill) A.rect(REP_L, y, W, h, { fill: volby.fill });
    let x = REP_L;
    bunky.forEach((b, j) => {
      const t = j ? [b.t] : b.t;
      if (t.some(Boolean)) A.text(x + 0.05, y + pad, sirky[j] - 0.1, h - 2 * pad, t, { pt, valign: j ? "m" : "t", align: j ? "c" : "l", color: b.color || T.text, bold: !!(volby.tucne || b.bold || b.color) });
      x += sirky[j];
    });
    A.line(REP_L, y + h, REP_L + W, y + h, { color: T.border, lw: volby.hrubo ? 1 : 0.5 });
    y += h;
  };
  const hSuc = lh + 2 * pad, sucty = 1;
  let i = od;
  for (; i < E.riadky.length; i++) {
    const r = E.riadky[i], nazov = repZalom(r.oblast, sirky[0] - 0.1, pt, false, T.font, 3), h = nazov.length * lh + 2 * pad;
    // posledný riadok sa kreslí len so súčtami pod sebou; inak ide aj so súčtami na ďalšiu stranu
    if (y + h + (i === E.riadky.length - 1 ? sucty * hSuc : 0) > maxY) break;
    riadok([{ t: nazov }].concat(r.hodnoty.map(v => ({ t: c(v) })), [{ t: c(r.spolu), bold: true }]), h, { fill: (i - od) % 2 === 1 ? T.rowTint : null });
  }
  if (!E.riadky.length) { A.text(REP_L, y + 0.05, W, 0.3, "V tomto mesiaci súbor nemá žiadne človekodni.", { pt: 10, color: T.textSec }); y += 0.4; }
  if (i < E.riadky.length || y + sucty * hSuc > maxY + 0.01) return i;
  A.line(REP_L, y, REP_L + W, y, { color: T.textSec, lw: 1 });
  riadok([{ t: ["Spolu za mesiac"] }].concat(E.stlpce.map(e => ({ t: c(e.mesiac) })), [{ t: c(E.spolu) }]), hSuc, { tucne: true, fill: T.bgSec });
  return i;
}
function repAnNadpis(A, T, x, y, w, t){ A.text(x, y, w, 0.24, String(t).toUpperCase(), { pt: 10, bold: true, color: T.textSec }); }
// skladaný pás: časti [{n, farba, text}]; počet vnútri, keď sa zmestí
function repAnPas(A, T, x, y, w, h, casti){
  const spolu = casti.reduce((s, c) => s + c.n, 0) || 1;
  A.rect(x, y, w, h, { fill: T.bgSec });
  let cx = x;
  for (const c of casti) {
    if (!c.n) continue;
    const cw = w * c.n / spolu;
    A.rect(cx, y, cw, h, { fill: c.farba });
    if (cw > 0.3) A.text(cx, y, cw, h, String(c.n), { pt: 9, bold: true, color: c.text || T.white, align: "c" });
    cx += cw;
  }
}
function repAnLegenda(A, T, x, y, polozky){
  for (const [farba, t, obrys] of polozky) {
    A.rect(x, y + 0.04, 0.2, 0.12, obrys ? { fill: T.bg, line: farba, lw: 1 } : { fill: farba });
    const w = repSirkaTextu(t, 8.5, false, T.font) + 0.1;
    A.text(x + 0.26, y, w, 0.2, t, { pt: 8.5, color: T.textSec }); x += 0.26 + w + 0.22;
  }
}
Object.assign(REP_LAYOUTY, {
  anPrehlad(s, view, T){
    const strany = [], G = s.gantt, os = s.os;
    const x0 = REP_L + 3.6, x1 = REP_W - REP_L - 0.05, dniOs = Math.max(1, repDni(os.od, os.do));
    const xOf = d => x0 + (x1 - x0) * Math.max(0, Math.min(1, repDni(os.od, d) / dniOs));
    const mes = [];
    for (let m = os.od; m <= os.do && mes.length < 30;) { const dt = new Date(repMs(m)), dalsi = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1)).toISOString().slice(0, 10); mes.push([m, dalsi, REP_MESIACE[dt.getUTCMonth()] + " " + String(dt.getUTCFullYear()).slice(2)]); m = dalsi; }
    let i = 0, prva = true;
    while (prva || i < G.length) {
      const { A, y: y0 } = repAnStrana(T, view, prva ? "Stav projektu" : "Harmonogram — pokračovanie", view.nazov || "Stav projektu", s.zdroj);
      let y = y0;
      if (prva) { repDlazdice(A, T, s.kpi, y, 0.78, view.farby); y += 0.78 + 0.16; }
      repAnNadpis(A, T, REP_L, y, REP_CW, "Harmonogram"); y += 0.28;
      if (!G.length) { A.text(REP_L, y, REP_CW, 0.3, "Profil nemá oblasti na zobrazenie — doplňte ich v profile programu.", { pt: 11, color: T.textSec }); strany.push({ prvky: A.prvky, nadpis: "Prehľad" }); break; }
      const popisy = mes.length > 14 ? mes.filter((_, k) => k % 2 === 0) : mes;
      for (const [a, b, t] of popisy) A.text(xOf(a), y, Math.max(0.3, xOf(repMin(b, os.do)) - xOf(a)), 0.2, t, { pt: 8, color: T.textTer, align: mes.length > 14 ? "l" : "c" });
      const yRad = y + 0.24, yKon = 6.72;
      const zvysok = G.length - i, rh = Math.max(0.2, Math.min(0.26, (yKon - yRad) / zvysok)), kolko = Math.max(1, Math.min(zvysok, Math.floor((yKon - yRad) / rh)));
      for (const [a] of mes.slice(1)) A.line(xOf(a), yRad, xOf(a), yRad + kolko * rh, { color: T.border, lw: 0.5 });
      G.slice(i, i + kolko).forEach((r, k) => {
        const yy = yRad + k * rh, ym = yy + rh / 2;
        if (r.skupina) { A.text(REP_L, yy, 3.5, rh, repSkrat(r.skupina, 3.5, 8, true, T.font), { pt: 8, bold: true, color: T.textTer }); A.line(REP_L, yy + 0.01, x1, yy + 0.01, { color: T.border, lw: 0.5 }); return; }
        A.text(REP_L, yy, 2.95, rh, repSkrat(r.nazov, 2.95, 9, true, T.font), { pt: 9, bold: true, color: r.nenapl ? T.textTer : T.text });
        if (r.nenapl) { A.text(x0, yy, 3, rh, "bez termínov v pláne", { pt: 8, italic: true, color: T.textTer }); return; }
        A.text(REP_L + 2.98, yy, 0.5, rh, r.pct + " %", { pt: 8, bold: true, color: r.po ? T.red : repFarbaStavu(r.pct, view.farby, T), align: "r" });
        if (r.body) {
          const xs = r.body.map(b => xOf(b.d));
          A.line(Math.min.apply(null, xs), ym, Math.max.apply(null, xs), ym, { color: T.conn, lw: 1 });
          r.body.forEach(b => A.mark("kruh", xOf(b.d), ym, Math.min(0.13, rh * 0.6), b.hot ? { fill: T.green, line: T.green, lw: 1 } : b.po ? { fill: T.bg, line: T.red, lw: 1.5 } : { fill: T.bg, line: T.accent2, lw: 1.25 }));
          return;
        }
        const xa = xOf(r.s), xb = Math.max(xa + 0.06, xOf(r.f)), bh = Math.min(0.11, rh * 0.5);
        A.rect(xa, ym - bh / 2, xb - xa, bh, { fill: r.po ? T.redLt : T.blueLt });
        if (r.pct > 0) A.rect(xa, ym - bh / 2, (xb - xa) * Math.min(100, r.pct) / 100, bh, { fill: r.pct >= 100 ? T.green : r.po ? T.red : T.blue });
        const t = (r.pct >= 100 ? "✓" : repDM(r.f) + (r.po ? " ⚠" : "")) + (r.pozn ? " · " + r.pozn : ""), wt = Math.min(3, REP_W - REP_L - (xb + 0.06));
        if (wt > 0.5) A.text(xb + 0.06, yy, wt, rh, repSkrat(t, wt, 7.5, !!r.po, T.font), { pt: 7.5, bold: !!r.po, color: r.po ? T.red : T.textSec });
      });
      if (view.stavKuDnu >= os.od && view.stavKuDnu <= os.do) {
        const xd = xOf(view.stavKuDnu), dt = "DNES " + repDM(view.stavKuDnu), dw = repSirkaTextu(dt, 7.5, true, T.font) + 0.12, xt = Math.max(REP_L, Math.min(REP_W - REP_L - dw, xd - dw / 2));
        A.line(xd, yRad - 0.04, xd, yRad + kolko * rh, { color: T.red, lw: 1.25, dash: true });
        A.rect(xt, yRad - 0.2, dw, 0.17, { fill: T.red }); A.text(xt, yRad - 0.2, dw, 0.17, dt, { pt: 7.5, bold: true, color: T.white, align: "c" });
      }
      repAnLegenda(A, T, REP_L, 6.82, [[T.green, "hotové"], [T.blue, "prebieha"], [T.blueLt, "plánované"], [T.red, "po termíne"], [T.accent2, "pravidelná dodávka", true]]);
      strany.push({ prvky: A.prvky, nadpis: prva ? "Prehľad" : "Harmonogram — pokračovanie" });
      i += kolko; prva = false;
    }
    return strany;
  },
  anMatica(s, view, T){
    const M = s.matica, strany = [], nK = M.kroky.length;
    const wN = 3.55, wP = 0.6, wK = (REP_CW - wN - wP) / nK, hH = 0.46, naStranu = 12;
    for (let od = 0; od < M.riadky.length || !od; od += naStranu) {
      const { A, y: y0 } = repAnStrana(T, view, "Výstupy projektu" + (od ? " — pokračovanie" : ""), repSkrat(M.nazov + " podľa krokov", 9.6, 21, true, T.font), s.zdroj);
      let y = y0 + 0.1;
      A.rect(REP_L, y, REP_CW, hH, { fill: T.tableHead });
      A.text(REP_L + 0.08, y, wN, hH, "Výstup", { pt: 9.5, bold: true, color: T.tableHeadText });
      A.text(REP_L + wN, y, wP - 0.08, hH, "Postup", { pt: 9.5, bold: true, color: T.tableHeadText, align: "r" });
      M.kroky.forEach((n, j) => A.text(REP_L + wN + wP + j * wK + 0.04, y, wK - 0.08, hH, repZalom((j + 1) + " · " + n, wK - 0.1, 8.5, true, T.font, 2), { pt: 8.5, bold: true, color: T.tableHeadText, align: "c", lh: 1.1 }));
      y += hH;
      const R = M.riadky.slice(od, od + naStranu), rh = Math.min(0.46, (6.6 - y) / Math.max(1, R.length));
      R.forEach((v, i) => {
        const yy = y + i * rh, xN = v.kod ? REP_L + 0.62 : REP_L + 0.08, wNazov = REP_L + wN - xN - 0.08;
        if (i % 2 === 1) A.rect(REP_L, yy, REP_CW, rh, { fill: T.rowTint });
        if (v.kod) A.text(REP_L + 0.08, yy, 0.52, rh, repSkrat(v.kod, 0.52, 11, true, T.font), { pt: 11, bold: true, color: v.nenapl ? T.textTer : T.accent });
        A.text(xN, yy, wNazov, rh, repSkrat(v.nazov, wNazov, 10.5, false, T.font), { pt: 10.5, color: v.nenapl ? T.textTer : T.text });
        A.text(REP_L + wN, yy, wP - 0.08, rh, v.nenapl ? "—" : v.pct + " %", { pt: 10, bold: true, color: v.nenapl ? T.textTer : repFarbaStavu(v.pct, view.farby, T), align: "r" });
        v.kroky.forEach((k, j) => {
          const x = REP_L + wN + wP + j * wK + 0.08, w = wK - 0.16, h = rh - 0.14, py = yy + 0.07, r = 0.05, pt = wK < 1.3 ? 8 : 9.5;
          if (!k) { A.text(x, py, w, h, "·", { pt: 10, color: T.textTer, align: "c" }); return; }
          if (k.stav === "bez") { A.rect(x, py, w, h, { fill: T.bg, line: T.border, lw: 0.75, r }); A.text(x, py, w, h, repSkrat("bez termínu", w, pt - 1, false, T.font), { pt: pt - 1, italic: true, color: T.textTer, align: "c" }); return; }
          if (k.stav === "hotove") { A.rect(x, py, w, h, { fill: T.green, r }); A.text(x, py, w, h, "✓ " + repDM(k.f), { pt, bold: true, color: T.white, align: "c" }); return; }
          if (k.stav === "prebieha") {
            A.rect(x, py, w, h, { fill: k.po ? T.redLt : T.blueLt, r }); A.rect(x, py, Math.max(0.1, w * k.pct / 100), h, { fill: k.po ? T.red : T.blue, r });
            A.text(x, py, w, h, repSkrat(k.pct + " % · do " + repDM(k.f) + (k.po ? " ⚠" : ""), w, pt, true, T.font), { pt, bold: true, color: T.text, align: "c" }); return;
          }
          A.rect(x, py, w, h, { fill: k.po ? T.redBg : T.bg, line: k.po ? T.red : T.accent2, lw: k.po ? 1.25 : 0.75, r });
          A.text(x, py, w, h, (k.jedenDen ? "" : "do ") + repDM(k.f) + (k.po ? " ⚠" : ""), { pt, bold: !!k.po, color: k.po ? T.red : T.textSec, align: "c" });
        });
        A.line(REP_L, yy + rh, REP_L + REP_CW, yy + rh, { color: T.border, lw: 0.5 });
      });
      repAnLegenda(A, T, REP_L, 6.78, [[T.green, "hotové"], [T.blue, "prebieha (podiel = % v pláne)"], [T.accent2, "plánované", true], [T.red, "po termíne", true], [T.border, "bez termínu v pláne", true]]);
      strany.push({ prvky: A.prvky, nadpis: M.nazov + (od ? " — pokračovanie" : "") });
    }
    return strany;
  },
  anPoziadavky(s, view, T){
    const { A, y: y0 } = repAnStrana(T, view, "Dátové požiadavky", "Prijaté dáta po skupinách a čo blokuje analýzy", s.zdroj);
    let y = y0 + 0.08;
    repAnNadpis(A, T, REP_L, y, REP_CW, "Skupiny · prijaté / čaká v termíne / po termíne"); y += 0.3;
    const G = s.skupiny.slice(0, 8), wN = 3.3, wT = 1.7, xB = REP_L + wN, wB = REP_CW - wN - wT - 0.2, rh = G.length > 5 ? 0.32 : 0.4, max = Math.max.apply(null, G.map(g => g.spolu).concat([1]));
    G.forEach((g, i) => {
      const yy = y + i * rh;
      A.text(REP_L, yy, wN - 0.1, rh, repSkrat(g.nazov, wN - 0.1, 11, true, T.font), { pt: 11, bold: true });
      repAnPas(A, T, xB, yy + 0.08, Math.max(0.3, wB * g.spolu / max), rh - 0.16, [{ n: g.prijate, farba: T.green }, { n: g.spolu - g.prijate - g.po, farba: T.blueLt, text: T.text }, { n: g.po, farba: T.red }]);
      A.text(xB + wB + 0.2, yy, wT, rh, g.termin ? "termín " + repDM(g.termin) : "termín v registri chýba", { pt: g.termin ? 10 : 8.5, bold: !!g.po, color: g.po ? T.red : T.textSec, align: "r" });
    });
    y += G.length * rh + 0.06;
    repAnLegenda(A, T, xB, y, [[T.green, "prijaté"], [T.blueLt, "čaká, v termíne"], [T.red, "po termíne"]]); y += 0.36;
    repAnNadpis(A, T, REP_L, y, REP_CW, "Po termíne · zoradené podľa počtu hypotéz, ktoré na dátach stoja (" + s.meskaju.length + ")"); y += 0.28;
    const tab = { stlpce: [{ n: "ID", w: 0.07 }, { n: "Dátová požiadavka", w: 0.37 }, { n: "Podoba", w: 0.1 }, { n: "Dôvernosť", w: 0.16 }, { n: "Termín", w: 0.1 }, { n: "Čakajúce hypotézy", w: 0.2 }], prazdne: "Žiadna dátová požiadavka nie je po termíne.",
      riadky: s.meskaju.map(d => ({ b: [d.id, d.popis, d.podoba || "—", d.dovernost || "—", repDM(d.termin), d.vRegistri ? (d.hypotez ? String(d.hypotez) : "—") : "nie je v registri"], farby: d.vRegistri ? { 4: "red" } : { 4: "red", 5: "amber" } })) };
    const koniec = repKresliTabulku(A, T, REP_L, y, REP_CW, tab, 0, 6.85, 9);
    if (koniec < tab.riadky.length) A.text(REP_L, 6.88, REP_CW / 2, 0.18, "+ " + (tab.riadky.length - koniec) + " ďalších", { pt: 8, italic: true, color: T.textTer });
    return [{ prvky: A.prvky, nadpis: "Dátové požiadavky" }];
  },
  anHypotezy(s, view, T){
    const { A, y: y0 } = repAnStrana(T, view, "Hypotézy", "Koľko hypotéz sa už dá overiť", s.zdroj), p = s.pocty;
    let y = y0;
    repDlazdice(A, T, [{ popis: "Hypotéz spolu", hodnota: String(p.hyp), sub: "v registri projektu", akcent: "textSec" },
      { popis: "Overené", hodnota: String(p.hypOverene), sub: "potvrdené alebo vyvrátené", akcent: "green" },
      { popis: "Pripravené na overenie", hodnota: String(p.hypPripravene), sub: "všetky potrebné dáta prijaté", akcent: p.hypPripravene ? "green" : "red" },
      { popis: "Čiastočne pokryté dátami", hodnota: String(p.hypCiastocne), sub: "aspoň jedna požiadavka prijatá", akcent: "amber" },
      { popis: "Bez dát", hodnota: String(p.hypBezDat), sub: "žiadna požiadavka prijatá", akcent: p.hypBezDat ? "red" : "green" }], y, 0.8); y += 0.8 + 0.24;
    const wL = 5.1, xR = REP_L + wL + 0.35, wR = REP_CW - wL - 0.35;
    repAnNadpis(A, T, REP_L, y, wL, "Po oblastiach"); repAnNadpis(A, T, xR, y, wR, "Najbližšie k overeniu"); y += 0.3;
    const O = s.oblasti.slice(0, 14), rh = Math.min(0.46, (6.5 - y) / Math.max(1, O.length)), max = Math.max.apply(null, O.map(o => o.spolu).concat([1]));
    O.forEach((o, i) => {
      const yy = y + i * rh;
      A.text(REP_L, yy, 0.85, rh, repSkrat(o.oblast, 0.85, 11, true, T.font), { pt: 11, bold: true });
      A.text(REP_L + 0.85, yy, 0.3, rh, String(o.spolu), { pt: 10, color: T.textSec, align: "r" });
      repAnPas(A, T, REP_L + 1.3, yy + rh * 0.2, Math.max(0.3, (wL - 1.3) * o.spolu / max), rh * 0.6, [{ n: o.overene, farba: T.green }, { n: o.pripravene, farba: T.blue },
        { n: o.ciastocne, farba: T.amberLt, text: T.text }, { n: o.spolu - o.overene - o.pripravene - o.ciastocne, farba: T.border, text: T.textSec }]);
    });
    repAnLegenda(A, T, REP_L, 6.72, [[T.green, "overená"], [T.blue, "pripravená"], [T.amberLt, "čiastočne"], [T.border, "bez dát"]]);
    const tab = { stlpce: [{ n: "ID", w: 0.15 }, { n: "Hypotéza", w: 0.45 }, { n: "Dáta", w: 0.1 }, { n: "Chýba", w: 0.3 }], prazdne: "Žiadna hypotéza nemá prijatú ani jednu dátovú požiadavku.",
      riadky: s.najblizsie.map(h => ({ b: [h.id, h.nazov, h.prijate + " / " + h.spolu, h.chyba || "—"], farby: { 2: h.pripravena ? "green" : "amber" } })) };
    const kon = repKresliTabulku(A, T, xR, y, wR, tab, 0, 6.8, 9);
    if (kon < tab.riadky.length) A.text(xR, 6.84, wR, 0.18, "+ " + (tab.riadky.length - kon) + " ďalších", { pt: 8, italic: true, color: T.textTer });
    return [{ prvky: A.prvky, nadpis: "Hypotézy" }];
  },
  anRizika(s, view, T){
    const { A, y: y0 } = repAnStrana(T, view, "Riziká projektu", "Riziká podľa pravdepodobnosti a dopadu", s.zdroj), R = s.rizika;
    let y = y0 + 0.1;
    const wL = 5.2, xR = REP_L + wL + 0.4, wR = REP_CW - wL - 0.4;
    repAnNadpis(A, T, REP_L, y, wL, "Mriežka rizík"); repAnNadpis(A, T, xR, y, wR, "Najvyššie riziká a opatrenia"); y += 0.32;
    const slovo = { V: "vysoká", S: "stredná", N: "nízka" }, slovoD = { V: "vysoký", S: "stredný", N: "nízky" };
    const gx = REP_L + 0.95, gw = (wL - 0.95) / 3, gh = (6.3 - y) / 3;
    A.text(REP_L, y - 0.02, 0.9, 0.18, "Pravdepodobnosť", { pt: 8, color: T.textTer });
    ["V", "S", "N"].forEach((p, i) => {
      A.text(REP_L, y + i * gh, 0.85, gh, slovo[p], { pt: 10, bold: true, color: T.textSec, align: "r" });
      ["N", "S", "V"].forEach((d, j) => {
        const rs = R.filter(r => r.p === p && r.d === d), skore = (3 - i) * (j + 1);
        const fill = skore >= 9 ? T.redLt : skore >= 6 ? T.amberLt : skore >= 3 ? T.bgSec : T.greenLt, x = gx + j * gw, yy = y + i * gh;
        A.rect(x + 0.04, yy + 0.04, gw - 0.08, gh - 0.08, { fill: rs.length ? fill : T.bg, line: T.border, lw: 0.5, r: T.rounded ? 0.06 : 0 });
        if (!rs.length) return;
        A.text(x + 0.14, yy + 0.1, 0.8, 0.4, String(rs.length), { pt: 22, bold: true, color: skore >= 9 ? T.redDark : T.text });
        const ids = repZalom(rs.map(r => r.id).join("  "), gw - 0.3, 9, false, T.font, Math.max(1, Math.floor((gh - 0.7) / 0.16)));
        A.text(x + 0.14, yy + 0.55, gw - 0.3, gh - 0.65, ids, { pt: 9, valign: "t", color: T.textSec });
      });
    });
    ["N", "S", "V"].forEach((d, j) => A.text(gx + j * gw, y + 3 * gh + 0.02, gw, 0.22, slovoD[d], { pt: 10, bold: true, color: T.textSec, align: "c" }));
    A.text(gx, y + 3 * gh + 0.24, 3 * gw, 0.2, "Dopad", { pt: 8, color: T.textTer, align: "c" });
    const bez = R.filter(r => !r.p || !r.d).length;
    const tab = { stlpce: [{ n: "ID", w: 0.07 }, { n: "P×D", w: 0.07 }, { n: "Riziko", w: 0.36 }, { n: "Opatrenie", w: 0.34 }, { n: "Vlastník", w: 0.16 }],
      riadky: R.map(r => ({ b: [r.id, (r.p || "?") + " × " + (r.d || "?"), r.popis, r.opatrenie || "—", r.vlastnik || "—"], farby: r.p === "V" && r.d === "V" ? { 1: "red" } : r.p === "V" || r.d === "V" ? { 1: "amber" } : {} })) };
    const kon = repKresliTabulku(A, T, xR, y, wR, tab, 0, 6.75, 8.5);
    A.text(xR, 6.8, wR, 0.18, "Zobrazených " + kon + " z " + R.length + (bez ? " · " + bez + " bez pravdepodobnosti alebo dopadu (mimo mriežky)" : ""), { pt: 8, italic: true, color: T.textTer });
    return [{ prvky: A.prvky, nadpis: "Riziká" }];
  },
  anTabulka(s, view, T){
    const strany = [];
    let i = 0, n = 0;
    do {
      const { A, y: y0 } = repAnStrana(T, view, s.kicker + (n ? " — pokračovanie" : ""), s.nadpis, s.zdroj);
      const dalsi = repKresliTabulku(A, T, REP_L, y0 + 0.1, REP_CW, s.tab, i, 6.95, s.pt || 9);
      strany.push({ prvky: A.prvky, nadpis: s.nazov + (n ? " — pokračovanie" : "") });
      if (dalsi <= i) break;
      i = dalsi; n++;
    } while (i < s.tab.riadky.length && n < 6);
    return strany;
  },
  anCerpanie(s, view, T){
    const E = s.experti || null, C = s.cerpanie, strany = [];
    const { A, y: y0 } = repAnStrana(T, view, E ? "Kapacita" : "Kapacita a pravidelné dodávky", E ? "Čerpanie človekodní expertov — " + repMdMesiacText(E.mesiac) : "Čerpanie človekodní" + (s.serie.length ? " a pravidelné dodávky" : ""), s.zdroj);
    let y = y0 + 0.1;
    repAnNadpis(A, T, REP_L, y, REP_CW, "Čerpanie človekodní" + (E ? " od začiatku projektu" : "") + (C.mdLimit ? " oproti limitu" : "")); y += E ? 0.3 : 0.34;
    const w = REP_CW, h = E ? 0.36 : 0.5, max = Math.max(C.mdLimit || 0, C.md || 0, 1), xH = C.mdHranica && C.mdLimit ? REP_L + w * Math.min(1, C.mdHranica / max) : null, xLim = C.mdLimit ? REP_L + w * C.mdLimit / max : null;
    A.rect(REP_L, y, w, h, { fill: T.bgSec, r: T.rounded ? 0.06 : 0 });
    if (xH != null) A.rect(xH, y, xLim - xH, h, { fill: T.amberLt });
    if (C.md == null) A.text(REP_L + 0.2, y, w * 0.7, h, "Skutočné čerpanie nie je načítané — v Úsudku cyklu ho doplní tlačidlo „Načítať z Pracovného výkazu“.", { pt: 11, italic: true, color: T.textSec });
    else {
      const f = C.mdLimit && C.md > C.mdLimit ? T.red : C.mdHranica && C.md >= C.mdHranica ? T.amber : T.green, wm = Math.max(0.04, w * C.md / max), t = repAnCislo(C.md) + " MD" + (C.mdLimit ? " · " + Math.round(100 * C.md / C.mdLimit) + " % limitu" : "");
      A.rect(REP_L, y, wm, h, { fill: f });
      if (wm > repSirkaTextu(t, 12, true, T.font) + 0.3) A.text(REP_L + 0.15, y, wm - 0.2, h, t, { pt: 12, bold: true, color: T.white });
      else A.text(REP_L + wm + 0.12, y, 4, h, t, { pt: 12, bold: true, color: T.text });
    }
    if (xH != null) A.line(xH, y - 0.08, xH, y + h + 0.08, { color: T.amber, lw: 1.5 });
    A.text(REP_L, y + h + 0.06, 1, 0.2, "0", { pt: 9, color: T.textTer });
    if (xH != null) { const xt = Math.max(REP_L + 0.5, Math.min(REP_W - REP_L - 5, xH - 1.5)); A.text(xt, y + h + 0.06, 3, 0.2, "hranica upozornenia " + C.mdHranica + " MD", { pt: 9, bold: true, color: T.amber, align: "c" }); }
    if (C.mdLimit) A.text(REP_L + w - 2, y + h + 0.06, 2, 0.2, "limit " + C.mdLimit + " MD", { pt: 9, bold: true, color: T.text, align: "r" });
    y += h + (E ? 0.42 : 0.6);
    let AT = A;
    if (E) {
      // matica mesiaca; čo sa nezmestí, pokračuje na ďalšej strane, pravidelné dodávky idú na vlastnú
      repAnNadpis(A, T, REP_L, y, REP_CW, "Človekodni za " + repMdMesiacText(E.mesiac) + (E.popis ? " (" + E.popis + ")" : "") + " — oblasti × experti"); y += 0.3;
      let i = repAnExpertiTab(A, T, y, 6.72, E, 0), n = 0;
      strany.push({ prvky: A.prvky, nadpis: "Čerpanie MD" });
      while (i < E.riadky.length && n < 4) {
        const S2 = repAnStrana(T, view, "Kapacita — pokračovanie", "Čerpanie človekodní expertov — " + repMdMesiacText(E.mesiac), s.zdroj), d = repAnExpertiTab(S2.A, T, S2.y + 0.1, 6.72, E, i);
        strany.push({ prvky: S2.A.prvky, nadpis: "Čerpanie MD — pokračovanie" });
        if (d <= i) break;
        i = d; n++;
      }
      if (!s.serie.length) return strany;
      const S3 = repAnStrana(T, view, "Kapacita a pravidelné dodávky", "Pravidelné dodávky", s.zdroj);
      AT = S3.A; y = S3.y + 0.1;
      strany.push({ prvky: AT.prvky, nadpis: "Pravidelné dodávky" });
    }
    repAnNadpis(AT, T, REP_L, y, REP_CW, s.serie.length ? (E ? "Pravidelné dodávky a človekodni po mesiacoch" : "Pravidelné dodávky a vykázané človekodni") : "Vykázané človekodni po mesiacoch"); y += 0.3;
    const nS = s.serie.length, wS = nS ? 0.54 / nS : 0;
    const bunka = b => (!b ? "—" : b.hot ? "✓ odovzdané " + repDM(b.f) : b.nenapl ? "bez termínu" : repDM(b.f) + (b.po ? " · po termíne" : ""));
    const md = x => (x == null ? "—" : repAnCislo(x));
    const tab = { stlpce: [{ n: "Obdobie", w: nS ? 0.2 : 0.5 }].concat(s.serie.map(n => ({ n, w: wS })), [{ n: "Vykázané MD", w: nS ? 0.13 : 0.25 }, { n: "Kumulatívne", w: nS ? 0.13 : 0.25 }]), prazdne: "Žiadne vykázané hodiny.",
      riadky: s.riadky.map(r => { const farby = {}; r.body.forEach((b, j) => { if (b && b.po) farby[j + 1] = "red"; else if (b && b.hot) farby[j + 1] = "green"; }); return { b: [r.obdobie].concat(r.body.map(bunka), [md(r.md), md(r.kum)]), farby }; }) };
    if (E) tab.stlpce[tab.stlpce.length - 2].n = "MD v mesiaci";
    repKresliTabulku(AT, T, REP_L, y, REP_CW, tab, 0, 6.6, 10.5);
    if (s.mimo) AT.text(REP_L, 6.7, REP_CW, 0.2, "Mimo období v tabuľke je vykázaných ďalších " + repAnCislo(s.mimo) + " MD (sú v súčte čerpania).", { pt: 9, italic: true, color: T.textTer });
    return E ? strany : [{ prvky: A.prvky, nadpis: "Čerpanie MD" }];
  },
  anNajblizsie(s, view, T){
    const { A, y: y0 } = repAnStrana(T, view, "Výhľad", "Čo je po termíne a čo nás čaká do štyroch týždňov", s.zdroj), y = y0 + 0.1, pol = s.polozky;
    const skup = [["Po termíne", -100000, -1], ["Do 7 dní", 0, 7], ["1–2 týždne", 8, 14], ["2–4 týždne", 15, 28]];
    const stlpce = [REP_L, REP_L + REP_CW / 2 + 0.15], wS = REP_CW / 2 - 0.15, rh = 0.27;
    let st = 0, yy = y, vynechane = 0;
    if (!pol.length) A.text(REP_L, y, REP_CW, 0.3, "Do štyroch týždňov nekončí žiadna nehotová úloha a nič nie je po termíne.", { pt: 11, color: T.textSec });
    for (const [nazov, od, po] of skup) {
      const ps = pol.filter(p => p.dni >= od && p.dni <= po);
      if (!ps.length) continue;
      if (st === 0 && (od >= 8 || yy + 0.3 + rh * Math.min(ps.length, 3) > 6.9)) { st = 1; yy = y; }
      if (yy + 0.32 + rh > 6.9) { vynechane += ps.length; continue; }
      A.text(stlpce[st], yy, wS, 0.26, nazov.toUpperCase() + " · " + ps.length, { pt: 9, bold: true, color: od < 0 ? T.red : T.textSec });
      A.line(stlpce[st], yy + 0.27, stlpce[st] + wS, yy + 0.27, { color: od < 0 ? T.red : T.border, lw: 0.5 }); yy += 0.32;
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k];
        if (yy + rh > 6.9) { if (st === 1) { vynechane += ps.length - k; break; } st = 1; yy = y; }
        const x = stlpce[st], xc = p.kde ? x + 1.5 : x + 0.72, wc = wS - (xc - x) - 0.65;
        A.text(x, yy, 0.7, rh, repDM(p.datum), { pt: 10, bold: true, color: p.dni < 0 ? T.red : p.dni <= 7 ? T.amber : T.text });
        if (p.kde) A.text(x + 0.72, yy, 0.75, rh, repSkrat(p.kde, 0.75, 10, true, T.font), { pt: 10, bold: true, color: T.accent });
        A.text(xc, yy, wc, rh, repSkrat(p.co, wc, 10, false, T.font), { pt: 10 });
        A.text(x + wS - 0.6, yy, 0.6, rh, p.pct + " %", { pt: 9, color: T.textTer, align: "r" });
        yy += rh;
      }
      yy += 0.14;
    }
    if (vynechane) A.text(REP_L, 6.9, REP_CW / 2, 0.18, "+ " + vynechane + " ďalších položiek sa na stranu nezmestilo", { pt: 8, italic: true, color: T.textTer });
    return [{ prvky: A.prvky, nadpis: "Najbližšie týždne" }];
  }
});

// ── Agregát pre návrh textu modelom: len čísla, termíny, kódy a názvy oblastí profilu ──
function repAnAiVstup(an){
  const p = an.pocty, c = an.cerpanie;
  return { poziadavky: { spolu: p.dp, prijate: p.dpPrijate, poTermine: p.dpPo, skupiny: an.skupiny.slice(0, 12).map((g, i) => ({ poradie: i + 1, spolu: g.spolu, prijate: g.prijate, poTermine: g.po, termin: g.termin })) },
    hypotezy: { spolu: p.hyp, overene: p.hypOverene, pripravene: p.hypPripravene, ciastocne: p.hypCiastocne, bezDat: p.hypBezDat },
    vystupy: { spolu: p.vyst, akceptovane: p.vystAkcept, bezTerminu: p.vystNenapl, poTermine: p.vystPo,
      riadky: an.matice.flatMap(m => m.riadky).filter(v => !v.nenapl).slice(0, 20).map(v => ({ oblast: v.cely, pct: v.pct, termin: v.f || null, krokyHotove: v.kroky.filter(k => k && k.stav === "hotove").length, krokySpolu: v.kroky.filter(Boolean).length, poTermine: v.po ? 1 : 0 })) },
    rizika: { spolu: p.riz, vysokeVysoke: p.rizVV }, rozhodnutia: { otvorene: p.body, poTermine: p.bodyPo }, dodavky: { poTermine: p.dodavkyPo },
    cerpanie: { md: c.md, limit: c.mdLimit || null, hranica: c.mdHranica || null }, zmeny: an.zmeny ? repAnAiZmeny(an.zmeny) : undefined };
}

// ── Appka: šablóna v profile, čerpanie z Pracovného výkazu, kontrola ──
function repSablonaNastav(pole, hodnota){
  const P = REP.profilNavrh, S = P.sablona = P.sablona || { typ: "standard", nazov: "" };
  if (pole === "typ") S.typ = REP_SABLONY[hodnota] ? hodnota : "standard";
  else if (pole === "nazov") S.nazov = String(hodnota || "").trim().slice(0, 60);
  else { const c = Number(String(hodnota).replace(",", ".")); P.an = P.an || {}; if (Number.isFinite(c) && c > 0) P.an[pole] = c; else delete P.an[pole]; }
  repPrekresli();
}
function repSablonaHtml(P){
  const S = P.sablona || {}, an = P.an || {}, typ = S.typ || "standard";
  const cislo = (pole, popis, ph) => '<div class="mfield" style="flex:1;min-width:150px"><label>' + popis + '</label><input inputmode="decimal" value="' + esc(an[pole] != null ? String(an[pole]) : "") + '" placeholder="' + esc(ph) + '" onchange="repSablonaNastav(\'' + pole + '\', this.value)"></div>';
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Šablóna reportu</b><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">' +
    '<div class="mfield" style="flex:2;min-width:240px"><label>Typ</label><select onchange="repSablonaNastav(\'typ\', this.value)">' + Object.keys(REP_SABLONY).map(k => '<option value="' + k + '"' + (k === typ ? " selected" : "") + ">" + esc(REP_SABLONY[k]) + "</option>").join("") + '</select></div>' +
    '<div class="mfield" style="flex:1;min-width:180px"><label>Názov šablóny</label><input value="' + esc(S.nazov || "") + '" maxlength="60" placeholder="napr. Report projektu" onchange="repSablonaNastav(\'nazov\', this.value)"></div></div>' +
    (typ === "analyticky" ? '<div style="display:flex;gap:10px;flex-wrap:wrap">' + cislo("mdLimit", "Limit človekodní (MD)", "z registra (hárok Prehľad)") + cislo("mdHranica", "Hranica upozornenia (MD)", "z registra") + cislo("hodinDen", "Hodín na 1 MD", "8") + '</div>' +
      '<div class="csub" style="margin:4px 0 0">Report sa skladá z plánu a z <b>registra projektu</b> (Excel s hárkami požiadaviek, hypotéz, rizík a otvorených bodov — nahráte ho v programe ako ďalší vstup): prehľad s harmonogramom, exekutívny súhrn, výstupy po krokoch, dátové požiadavky, hypotézy, riziká, otvorené body, čerpanie človekodní z Pracovného výkazu projektu, najbližšie týždne a kontrola dát. ' +
      'Fázy a míľniky nižšie táto šablóna nepotrebuje; oblasti a skupiny určujú riadky harmonogramu.</div>'
      : '<div class="csub" style="margin:4px 0 0">Roadmapa programu: kritická cesta po fázach, míľniky, oneskorenia a dohľad kvality z registrov.</div>') + '</div>';
}
// Hodiny po mesiacoch {mesiac: {pozícia: h}} → {mesiac: h}; prázdne mesiace vypadnú.
function repAnCerpanieZMesiacov(poMesiacoch){
  const out = {};
  for (const m of Object.keys(poMesiacoch || {}).sort()) { const h = Object.values(poMesiacoch[m] || {}).reduce((s, x) => s + (+x || 0), 0); if (h > 0) out[m] = Math.round(h * 100) / 100; }
  return out;
}
// Čerpanie = hodiny Pracovného výkazu projektu do stavu ku dňu, rátané ako výkaz
// (b2bCerpaniePoMesiacoch: hodiny dňa, úpravy výkazu, bez interných). Do cyklu ide
// SNÍMKA — uzavretý report sa neskorším zápisom hodín nezmení.
async function repAnCerpanieNacitaj(){
  const cid = REP.cyklus.id, stav = REP.cyklus.stav_ku_dnu, pid = REP.pid;
  try {
    REP.pracuje = "Načítavam hodiny z Pracovného výkazu…"; repPrekresli();
    const [pr, os, ak, zz, hd, pv] = await Promise.all([
      sb.from("b2b_projekty").select("*").eq("id", pid).maybeSingle(),
      sb.from("b2b_osoby").select("*").eq("projekt_id", pid).order("meno"),
      sb.from("b2b_aktivity").select("*").eq("projekt_id", pid).order("nazov"),
      b2bVsetky(() => sb.from("b2b_zaznamy").select("*").eq("projekt_id", pid).lte("datum", stav).order("datum").order("id")),
      b2bVsetky(() => sb.from("b2b_hodiny_dna").select("osoba_id,datum,hodiny,autor,upravene").eq("projekt_id", pid).lte("datum", stav).order("datum").order("osoba_id")),
      b2bPvHodinyMesiacov(pid) ]);
    for (const x of [pr, os, ak]) if (x.error) throw x.error;
    if (!pr.data) throw new Error("k Pracovnému výkazu tohto projektu nemáte prístup (modul Pracovný výkaz)");
    const pvDo = {};
    for (const m of Object.keys(pv || {})) { if (m > stav.slice(0, 7)) continue; pvDo[m] = {}; for (const k of Object.keys(pv[m])) if (String(k.split("|")[1] || "") <= stav) pvDo[m][k] = pv[m][k]; }
    const poM = b2bCerpaniePoMesiacoch({ pid, mesiac: null, projekt: pr.data, osoby: os.data || [], aktivity: ak.data || [], pvHodinyMes: pvDo }, zz || [], hd || []);
    if (!REP.cyklus || REP.cyklus.id !== cid) { REP.pracuje = ""; return repPrekresli(); }
    repUsudok().cerpanie = { zdroj: "vykazy", doDna: stav, nacitane: new Date().toISOString().slice(0, 10), mesiace: repAnCerpanieZMesiacov(poM) };
    REP.pracuje = "";
  } catch (e) { return repChyba(e, "Hodiny z Pracovného výkazu sa nepodarilo načítať"); }
  repPrekresli();
}
function repAnCerpanieZrus(){ delete repUsudok().cerpanie; repPrekresli(); }
// Mesiac matice človekodní expertov; predvolený (posledný mesiac súboru do stavu ku dňu) sa neukladá.
function repAnMdMesiac(kluc){
  const u = repUsudok(), e = (REP.kontextAn || {}).predvoleny;
  if (kluc && kluc !== e) u.mdMesiac = kluc; else delete u.mdMesiac;
  repPrekresli();
}
function repAnCerpanieHtml(K){
  const c = K.an.cerpanie, kon = REP.cyklus.stav === "koncept" && !REP.verziaSnimka && repMozemPisat();
  if (c.experti) {
    const E = c.experti;
    REP.kontextAn = { predvoleny: E.predvoleny };
    const moz = E.mesiace.map(m => '<option value="' + esc(m.mesiac) + '"' + (m.mesiac === E.mesiac ? " selected" : "") + ">" + esc(repMdMesiacText(m.mesiac) + " · " + repAnCislo(m.md) + " MD" + (m.mesiac === E.predvoleny ? " (podľa stavu ku dňu)" : "")) + "</option>").join("");
    return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Čerpanie človekodní</b><div class="csub" style="margin:2px 0 6px">Zo súboru <b>Človekodni expertov</b> (Súbory reportu): strana Čerpanie MD ukáže za vybraný mesiac oblasti v riadkoch a expertov v stĺpcoch; čerpanie od začiatku je súčet mesiacov súboru po tento mesiac. Hodiny z Pracovného výkazu sa v tomto reporte nepoužijú.</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end"><div class="mfield" style="min-width:240px"><label for="repAnMdMes">Mesiac na strane</label>' + (kon ? '<select id="repAnMdMes" onchange="repAnMdMesiac(this.value)">' + moz + "</select>" : "<div>" + esc(repMdMesiacText(E.mesiac)) + "</div>") + "</div>" +
      '<div style="padding-bottom:6px">Za mesiac <b>' + repAnCislo(E.spolu) + " MD</b> v " + E.riadky.length + " " + repSk(E.riadky.length, "oblasti", "oblastiach", "oblastiach") + " · od začiatku <b>" + repAnCislo(E.kum) + " MD</b>" + (c.mdLimit ? " z " + repAnCislo(c.mdLimit) + " MD (" + Math.round(100 * E.kum / c.mdLimit) + " %)" : "") + "</div></div></div>";
  }
  const stav = c.md == null ? "Zatiaľ nenačítané — strana Čerpanie MD je bez skutočnosti. Čerpanie po expertoch a oblastiach prinesie súbor Človekodni expertov (Súbory reportu → Nahrať)."
    : "Načítané " + repDMR(c.nacitane) + ": <b>" + repAnCislo(c.hodiny) + " h = " + repAnCislo(c.md) + " MD</b> do " + repDMR(c.doDna) + (c.mdLimit ? " (limit " + c.mdLimit + " MD)" : "") +
      (c.mesiace.length ? " · " + c.mesiace.map(m => esc(REP_MESIACE[+m.mesiac.slice(5, 7) - 1]) + " " + repAnCislo(m.md)).join(", ") : " · v projekte nie sú vykázané žiadne hodiny");
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Čerpanie človekodní</b><div class="csub" style="margin:2px 0 6px">Hodiny z <b>Pracovného výkazu</b> tohto projektu do stavu ku dňu, rátané ako spoločný výkaz (hodiny dňa, úpravy výkazu, bez interných záznamov); ' + c.hodDen + " h = 1 MD. Do reportu sa uloží snímka — po ďalšom zápise hodín ju načítajte znova.</div>" +
    '<div style="margin:0 0 6px">' + stav + "</div>" + (kon ? '<button class="aabtn' + (c.md == null ? " pri" : "") + '" onclick="repAnCerpanieNacitaj()">' + (c.md == null ? "Načítať z Pracovného výkazu" : "Načítať znova") + "</button>" +
      (c.md != null ? ' <button class="aabtn" onclick="repAnCerpanieZrus()">Odobrať</button>' : "") : "") + "</div>";
}
function repAnKontrolaHtml(K){
  const an = K.an;
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Plán × register projektu — ' + an.kontroly.length + ' nálezov</b><div class="csub" style="margin:2px 0 4px">' +
    (an.maRegister ? an.pocty.dp + " požiadaviek · " + an.pocty.hyp + " hypotéz · " + an.pocty.riz + " otvorených rizík · " + an.pocty.body + " otvorených bodov" : "Report nemá register projektu — vyberte ho cez Zmeniť súbory nad krokmi.") + "</div>" +
    an.kontroly.map(k => '<div style="padding:4px 0;border-top:1px solid var(--line)"><b>' + esc(k.nalez) + "</b> — " + esc(k.dosledok) + '<div class="csub" style="margin:0">plán: ' + esc(k.plan) + " · register: " + esc(k.register) + "</div></div>").join("") + "</div>";
}

// ═══ 46. Analytický projekt: porovnanie s minulým cyklom, trend, zdržania; súbory cyklu (R16, č. 352) ═══
// Starší bod sa počíta TÝM ISTÝM modelom (repAnModel) nad svojím plánom, svojím
// registrom a k svojmu stavu ku dňu — porovnanie nemá vlastné pravidlá, len
// odčíta dva modely. Bod bez vlastného registra berie register tohto cyklu
// (stav požiadaviek je z plánu) a riziká s otvorenými bodmi sa neporovnávajú.
function repAnHodinySnimky(c){
  if (!c || !c.mesiace) return null;
  return Math.round(100 * Object.values(c.mesiace).reduce((s, h) => s + (+h || 0), 0)) / 100;
}
function repAnBod(plan, reg, profil, stav, hodiny, pct, popis, vlastnyRegister, md){
  const mes = {}; mes[String(stav).slice(0, 7)] = +hodiny || 0;
  const cer = hodiny != null && Number.isFinite(+hodiny) ? { zdroj: "vykazy", doDna: stav, nacitane: stav, mesiace: mes } : null;
  return { stavKuDnu: stav, popis: popis || "", pct: pct == null ? null : pct, vlastnyRegister: vlastnyRegister !== false, an: repAnModel(plan, profil, reg, stav, cer, md || null) };
}
function repAnZoznam(xs, n){ n = n || 6; return xs.slice(0, n).join(", ") + (xs.length > n ? " + " + (xs.length - n) + " ďalších" : ""); }

// pred/teraz: { stavKuDnu, popis, pct, an, vlastnyRegister }. Prah posunu je ten istý ako pri roadmape.
function repAnZmeny(pred, teraz, volby){
  const prah = Math.max(1, +((volby || {}).posunDni) || REP_ZMENY_PRAHY.posunDni);
  const A = pred.an, B = teraz.an, a = A.pocty, b = B.pocty, reg = pred.vlastnyRegister !== false;
  const U = (kluc, popis, x, y, lepsie, podrobnosti) => ({ kluc, popis, pred: x == null ? null : x, teraz: y == null ? null : y, delta: x == null || y == null ? null : Math.round((y - x) * 10) / 10, lepsie: lepsie || "", podrobnosti: podrobnosti || "" });
  const pA = new Map(A.poziadavky.map(d => [d.id, d])), hA = new Map(A.hypotezy.map(h => [h.id, h]));
  const dpNove = B.poziadavky.filter(d => d.prijata && pA.has(d.id) && !pA.get(d.id).prijata).map(d => d.id);
  const dpNovoPo = B.poziadavky.filter(d => d.po && !(pA.get(d.id) || {}).po).map(d => d.id);
  const hotova = h => !!(h && (h.pripravena || h.overena));
  const hypPokrok = B.hypotezy.filter(h => hotova(h) && hA.has(h.id) && !hotova(hA.get(h.id))).map(h => h.id);
  const ids = xs => new Set(xs.map(x => x.id));
  const rA = ids(A.rizika), rB = ids(B.rizika), bA = ids(A.body), bB = ids(B.body);
  const nove = (xs, stare) => (reg ? xs.filter(x => !stare.has(x.id)).map(x => x.id) : []);
  const rizNove = nove(B.rizika, rA), rizZavrete = nove(A.rizika, rB), bodyNove = nove(B.body, bA), bodyZavrete = nove(A.body, bB);
  const vA = new Map(A.matice.flatMap(m => m.riadky).map(v => [v.uid, v]));
  const vystNove = B.matice.flatMap(m => m.riadky).filter(v => v.pct >= 100 && vA.has(v.uid) && vA.get(v.uid).pct < 100).map(v => v.kod || v.nazov);
  const pohyb = (n, z) => [n.length ? "nové: " + repAnZoznam(n) : "", z.length ? "uzavreté: " + repAnZoznam(z) : ""].filter(Boolean).join(" · ");
  const bezReg = "minulý cyklus nemal vlastný register";
  const uk = [U("postup", "Postup podľa plánu (%)", pred.pct, teraz.pct, "hore")];
  if (a.dp || b.dp) uk.push(U("dpPrijate", "Dátové požiadavky prijaté", a.dpPrijate, b.dpPrijate, "hore", dpNove.length ? "novo prijaté: " + repAnZoznam(dpNove) : ""),
    U("dpPo", "Dátové požiadavky po termíne", a.dpPo, b.dpPo, "dole", dpNovoPo.length ? "novo po termíne: " + repAnZoznam(dpNovoPo) : ""));
  if (a.hyp || b.hyp) uk.push(U("hypOverene", "Hypotézy overené", a.hypOverene, b.hypOverene, "hore"),
    U("hypPripravene", "Hypotézy pripravené na overenie", a.hypPripravene, b.hypPripravene, "hore", hypPokrok.length ? "pribudli: " + repAnZoznam(hypPokrok) : ""),
    U("hypCiastocne", "Hypotézy čiastočne pokryté dátami", a.hypCiastocne, b.hypCiastocne, ""));
  if (a.vyst || b.vyst) uk.push(U("vystAkcept", "Výstupy akceptované", a.vystAkcept, b.vystAkcept, "hore", vystNove.length ? "novo: " + repAnZoznam(vystNove) : ""),
    U("vystPo", "Výstupy s krokom po termíne", a.vystPo, b.vystPo, "dole"), U("vystNenapl", "Výstupy bez termínov v pláne", a.vystNenapl, b.vystNenapl, "dole"));
  if (B.maRegister) uk.push(U("riz", "Otvorené riziká", reg ? a.riz : null, b.riz, "dole", reg ? pohyb(rizNove, rizZavrete) : bezReg),
    U("rizVV", "Riziká vysoké × vysoké", reg ? a.rizVV : null, b.rizVV, "dole"),
    U("body", "Otvorené body na rozhodnutie", reg ? a.body : null, b.body, "dole", reg ? pohyb(bodyNove, bodyZavrete) : bezReg),
    U("bodyPo", "Otvorené body po termíne", reg ? a.bodyPo : null, b.bodyPo, "dole"));
  if (a.dodavkyPo || b.dodavkyPo) uk.push(U("dodavkyPo", "Pravidelné dodávky po termíne", a.dodavkyPo, b.dodavkyPo, "dole"));
  if (A.cerpanie.md != null || B.cerpanie.md != null) uk.push(U("md", "Čerpanie MD", A.cerpanie.md, B.cerpanie.md, ""));

  // zdržania: koncové úlohy plánu po UID; požiadavky majú termín v registri — idú po skupinách
  const uA = new Map(A.ulohy.map(u => [u.uid, u])), uB = new Set(B.ulohy.map(u => u.uid));
  const posuny = [], novoPo = [], naplanovane = [];
  for (const u of B.ulohy) {
    if (!u.list || u.dp) continue;
    const p = uA.get(u.uid);
    if (p && p.nenapl && !u.nenapl) naplanovane.push({ uid: u.uid, nazov: u.nazov, kde: u.kde, teraz: u.f });
    if (p && !p.nenapl && !u.nenapl && p.f && u.f) { const dni = repDni(p.f, u.f); if (Math.abs(dni) >= prah) posuny.push({ uid: u.uid, nazov: u.nazov, kde: u.kde, predtym: p.f, teraz: u.f, dni, hotove: u.pct >= 100, po: u.po }); }
    if (u.po && !(p && p.po)) novoPo.push({ uid: u.uid, nazov: u.nazov, kde: u.kde, termin: u.f, pct: u.pct, nova: !p });
  }
  const gA = new Map(A.skupiny.map(g => [g.nazov, g]));
  for (const g of B.skupiny) {
    const p = gA.get(g.nazov);
    if (!p || !p.termin || !g.termin || p.termin === g.termin) continue;
    const dni = repDni(p.termin, g.termin);
    if (Math.abs(dni) >= prah) posuny.push({ uid: null, nazov: g.nazov + " — termín dodania dát", kde: "", predtym: p.termin, teraz: g.termin, dni, hotove: g.prijate === g.spolu, po: g.po > 0 });
  }
  posuny.sort((x, y) => y.dni - x.dni || String(x.teraz).localeCompare(String(y.teraz)) || String(x.nazov).localeCompare(String(y.nazov)));
  novoPo.sort((x, y) => String(x.termin).localeCompare(String(y.termin)) || String(x.nazov).localeCompare(String(y.nazov)));
  const zdrz = posuny.filter(x => x.dni > 0);
  return { pred: { stavKuDnu: pred.stavKuDnu, popis: pred.popis || "" }, teraz: { stavKuDnu: teraz.stavKuDnu }, dni: repDni(pred.stavKuDnu, teraz.stavKuDnu), prah, vlastnyRegister: reg,
    ukazovatele: uk, posuny, novoPo, naplanovane, rozsah: { pridane: B.ulohy.filter(u => !uA.has(u.uid)).length, odobrate: A.ulohy.filter(u => !uB.has(u.uid)).length },
    sumar: { zdrzane: zdrz.length, uvolnene: posuny.length - zdrz.length, najviacDni: zdrz.length ? zdrz[0].dni : 0, novoPo: novoPo.length, naplanovane: naplanovane.length,
      dpNove: dpNove.length, dpNovoPo: dpNovoPo.length, hypPokrok: hypPokrok.length } };
}

// Trend: tie isté ukazovatele cez body zoradené podľa stavu ku dňu; posledný je tento cyklus.
function repAnTrend(body){
  const B = body.slice().sort((x, y) => (x.stavKuDnu < y.stavKuDnu ? -1 : x.stavKuDnu > y.stavKuDnu ? 1 : 0)).slice(-8);
  if (B.length < 2) return null;
  const p = x => x.an.pocty, R = (kluc, popis, fn, lepsie) => ({ kluc, popis, lepsie: lepsie || "", hodnoty: B.map(x => { const v = fn(x); return v == null ? null : v; }) });
  const r = x => x.vlastnyRegister !== false;
  const riadky = [R("postup", "Postup podľa plánu (%)", x => x.pct, "hore")];
  if (B.some(x => p(x).dp)) riadky.push(R("dpPrijate", "Dátové požiadavky prijaté", x => p(x).dpPrijate, "hore"), R("dpPo", "Dátové požiadavky po termíne", x => p(x).dpPo, "dole"));
  if (B.some(x => p(x).hyp)) riadky.push(R("hyp", "Hypotézy pripravené alebo overené", x => p(x).hypPripravene + p(x).hypOverene, "hore"));
  if (B.some(x => p(x).vyst)) riadky.push(R("vystAkcept", "Výstupy akceptované", x => p(x).vystAkcept, "hore"), R("vystNenapl", "Výstupy bez termínov v pláne", x => p(x).vystNenapl, "dole"));
  riadky.push(R("ulohyPo", "Úlohy plánu po termíne", x => x.an.ulohy.filter(u => u.list && !u.dp && u.po).length, "dole"));
  if (B[B.length - 1].an.maRegister) riadky.push(R("riz", "Otvorené riziká", x => (r(x) ? p(x).riz : null), "dole"), R("body", "Otvorené body na rozhodnutie", x => (r(x) ? p(x).body : null), "dole"),
    R("bodyPo", "Otvorené body po termíne", x => (r(x) ? p(x).bodyPo : null), "dole"));
  if (B.some(x => x.an.cerpanie.md != null)) riadky.push(R("md", "Čerpanie MD", x => x.an.cerpanie.md, ""));
  return { body: B.map(x => ({ stavKuDnu: x.stavKuDnu, popis: x.popis || "" })), riadky };
}

// Veta do automatického súhrnu a položky „vyžaduje pozornosť“.
function repAnZmenyVeta(z){
  if (!z) return "";
  const d = k => { const u = z.ukazovatele.find(x => x.kluc === k); return u && u.delta != null ? u.delta : null; }, c = [];
  const pp = d("postup"); if (pp) c.push("postup " + (pp > 0 ? "stúpol" : "klesol") + " o " + repAnCislo(Math.abs(pp)) + " p. b.");
  if (z.sumar.dpNove) c.push("pribudlo " + z.sumar.dpNove + " prijatých požiadaviek");
  if (z.sumar.hypPokrok) c.push(z.sumar.hypPokrok + " hypotéz sa dá novo overiť");
  if (z.sumar.zdrzane) c.push(z.sumar.zdrzane + " termínov sa posunulo neskôr (najviac o " + z.sumar.najviacDni + " dní)");
  if (z.sumar.novoPo) c.push(z.sumar.novoPo + " úloh sa novo dostalo po termíne");
  return "Od minulého reportu (" + repDMR(z.pred.stavKuDnu) + "): " + (c.length ? c.join(", ") + "." : "bez podstatnej zmeny.");
}
function repAnZmenyPozornost(z){
  const out = [];
  if (!z) return out;
  if (z.sumar.zdrzane) out.push({ kratky: "Zdržania", dovod: z.sumar.zdrzane + " termínov posunutých neskôr, najviac o " + z.sumar.najviacDni + " dní", zavaznost: z.sumar.najviacDni >= 4 * z.prah ? "vysoka" : "stredna" });
  if (z.sumar.novoPo) out.push({ kratky: "Nové oneskorenia", dovod: z.sumar.novoPo + " úloh sa od " + repDM(z.pred.stavKuDnu) + " dostalo po termíne", zavaznost: "stredna" });
  return out;
}

// Strany: zmeny od minula, zdržania, trend (všetky ako tabuľková strana šablóny).
function repAnZmenySnimky(an, vybrane){
  const S = [], z = an.zmeny, t = an.trend;
  const c = v => (v == null ? "—" : repAnCislo(v)), zn = v => (v == null ? "—" : v === 0 ? "bez zmeny" : (v > 0 ? "+" : "−") + repAnCislo(Math.abs(v)));
  const farba = (u, v) => (v == null || v === 0 || !u.lepsie ? null : (v > 0) === (u.lepsie === "hore") ? "green" : "red");
  if (z) {
    S.push({ kluc: "an-zmeny", typ: "anTabulka", nazov: "Zmeny od minula", zahrnuta: vybrane("an-zmeny"), kicker: "Zmeny od minulého reportu", nadpis: "Čo sa zmenilo od " + repDMR(z.pred.stavKuDnu) + " (" + z.dni + " dní)", pt: 10,
      zdroj: "Zdroj: porovnanie s " + (z.pred.popis || "cyklom k " + repDMR(z.pred.stavKuDnu)) + " · ten istý výpočet nad minulým plánom a registrom" + (z.vlastnyRegister ? "" : " · minulý cyklus nemal vlastný register — riziká a otvorené body sa neporovnávajú") +
        (z.rozsah.pridane || z.rozsah.odobrate ? " · úlohy plánu +" + z.rozsah.pridane + " / −" + z.rozsah.odobrate : ""),
      tab: { stlpce: [{ n: "Ukazovateľ", w: 0.3 }, { n: repDM(z.pred.stavKuDnu), w: 0.1 }, { n: repDM(z.teraz.stavKuDnu), w: 0.1 }, { n: "Zmena", w: 0.12 }, { n: "Podrobnosti", w: 0.38 }],
        riadky: z.ukazovatele.map(u => { const f = farba(u, u.delta); return { b: [u.popis, c(u.pred), c(u.teraz), zn(u.delta), u.podrobnosti], farby: f ? { 3: f } : {} }; }) } });
    const riadky = z.posuny.map(x => ({ b: [x.nazov, x.kde, repDMR(x.predtym), repDMR(x.teraz), (x.dni > 0 ? "+" : "−") + Math.abs(x.dni) + " dní", x.hotove ? "hotové" : x.po ? "po termíne" : "v termíne"], farby: Object.assign({ 4: x.dni > 0 ? "red" : "green" }, x.po ? { 5: "red" } : {}) }));
    const vPosunoch = new Set(z.posuny.map(x => x.uid).filter(x => x != null));
    for (const x of z.novoPo) if (!vPosunoch.has(x.uid)) riadky.push({ b: [x.nazov, x.kde, x.nova ? "nová úloha" : repDMR(x.termin), repDMR(x.termin), "—", "novo po termíne · " + x.pct + " %"], farby: { 5: "red" } });
    if (!riadky.length) riadky.push({ b: ["Žiadny termín sa neposunul o " + z.prah + " a viac dní a žiadna úloha sa novo nedostala po termíne.", "", "", "", "", ""] });
    S.push({ kluc: "an-zdrzania", typ: "anTabulka", nazov: "Zdržania", zahrnuta: vybrane("an-zdrzania"), kicker: "Zdržania", nadpis: "Posunuté termíny a nové oneskorenia od " + repDMR(z.pred.stavKuDnu), pt: 9,
      zdroj: "Zdroj: úlohy plánu porovnané po UID · posuny od " + z.prah + " dní · " + z.sumar.zdrzane + " neskôr, " + z.sumar.uvolnene + " skôr, " + z.sumar.novoPo + " novo po termíne" + (z.sumar.naplanovane ? " · " + z.sumar.naplanovane + " úloh dostalo termín prvýkrát" : ""),
      tab: { stlpce: [{ n: "Úloha", w: 0.38 }, { n: "Kde", w: 0.1 }, { n: "Pôvodný termín", w: 0.14 }, { n: "Nový termín", w: 0.14 }, { n: "Posun", w: 0.1 }, { n: "Stav", w: 0.14 }], riadky } });
  }
  if (t) {
    const n = t.body.length, w = 0.7 / n, rok = new Set(t.body.map(b => b.stavKuDnu.slice(0, 4))).size > 1;
    S.push({ kluc: "an-trend", typ: "anTabulka", nazov: "Trend", zahrnuta: vybrane("an-trend"), kicker: "Trend", nadpis: "Vývoj ukazovateľov po cykloch reportu", pt: 10,
      zdroj: "Zdroj: každý stĺpec je ten istý výpočet nad plánom a registrom svojho cyklu, k jeho stavu ku dňu · — = cyklus údaj nemá",
      tab: { stlpce: [{ n: "Ukazovateľ", w: 0.3 }].concat(t.body.map(b => ({ n: rok ? repDMR(b.stavKuDnu) : repDM(b.stavKuDnu), w }))),
        riadky: t.riadky.map(r => { const posl = r.hodnoty[n - 1], pr = r.hodnoty[n - 2], f = farba(r, posl == null || pr == null ? null : posl - pr), o = {}; if (f) o[n] = f; return { b: [r.popis].concat(r.hodnoty.map(c)), farby: o }; }) } });
  }
  return S;
}

// Kontext cyklu: bod porovnania a body trendu z obsahu cyklu (REP.plany sú načítané vstupy).
function repAnKontextZmien(O, P, an, model){
  const por = O.porovnanie || {}, stav = REP.cyklus.stav_ku_dnu, V = O.vstupy || {}, regT = V.register && REP.plany[V.register] ? REP.plany[V.register] : null;
  const bod = b => {
    const pl = b && b.plan && REP.plany[b.plan];
    if (!pl || !b.stavKuDnu || b.stavKuDnu >= stav) return null;
    const vl = !!(b.register && REP.plany[b.register]), m = repModelBodu(b.plan, b.stavKuDnu);
    return repAnBod(pl, vl ? REP.plany[b.register] : regT, P, b.stavKuDnu, b.hodiny, m ? m.program.pct : null, b.popis, vl, repAnMdVolby(b.md, b.mdMesiac));
  };
  const teraz = { stavKuDnu: stav, popis: "tento cyklus", pct: model.program.pct, an, vlastnyRegister: true };
  const pred = bod(por);
  const body = ((O.trend || {}).body || []).map(bod).filter(Boolean);
  return { zmeny: pred ? repAnZmeny(pred, teraz, (P.metriky && P.metriky.zmeny) || null) : null, trend: body.length ? repAnTrend(body.concat([teraz])) : null };
}
function repAnAiZmeny(z){
  const d = k => { const u = z.ukazovatele.find(x => x.kluc === k); return u && u.delta != null ? u.delta : null; };
  return { odDna: z.pred.stavKuDnu, dni: z.dni, postup: d("postup"), dpPrijate: d("dpPrijate"), dpPoTermine: d("dpPo"), hypPripravene: d("hypPripravene"), vystupyAkceptovane: d("vystAkcept"),
    zdrzaneTerminy: z.sumar.zdrzane, najvacsiPosunDni: z.sumar.najviacDni, novoPoTermine: z.sumar.novoPo, md: d("md") };
}

// ── Súbory použité v cykle: stiahnutie pôvodného súboru a zobrazenie výťahu ──
const REP_VSTUP_HLAVY = { id: "ID", popis: "Popis", vlna: "Vlna", termin: "Termín", dovernost: "Dôvernosť", podoba: "Podoba", stav: "Stav", mimo: "Mimo rozsahu", nazov: "Názov", skupina: "Skupina", priorita: "Priorita",
  dp: "Dátové požiadavky", p: "Pravdepodobnosť", d: "Dopad", opatrenie: "Opatrenie", vlastnik: "Vlastník", druh: "Druh", otazka: "Otázka / rozhodnutie", kto: "Rozhoduje", terminText: "Termín (text)" };
// Hárky výťahu vstupu: [{ nazov, stlpce, riadky }] — bunka je text alebo { t, uroven, suhrn } (úloha plánu).
function repVstupHarky(druh, obsah){
  const bunka = v => (v == null ? "" : Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "áno" : "") : typeof v === "object" ? JSON.stringify(v) : String(v));
  const tab = (nazov, R) => {
    R = (R || []).filter(r => r && typeof r === "object");
    const kluce = []; for (const r of R) for (const k of Object.keys(r)) if (k.charAt(0) !== "_" && !kluce.includes(k)) kluce.push(k);
    return { nazov: nazov + " (" + R.length + ")", stlpce: kluce.map(k => REP_VSTUP_HLAVY[k] || k), riadky: R.map(r => kluce.map(k => bunka(r[k]))) };
  };
  if (druh === "plan") return [{ nazov: "Úlohy plánu (" + ((obsah.ulohy || []).length) + ")", stlpce: ["UID", "Úloha", "Začiatok", "Koniec", "% hotové", "Míľnik"],
    riadky: (obsah.ulohy || []).map(u => [String(u.uid), { t: String(u.nazov || ""), uroven: u.uroven || 0, suhrn: !!u.suhrn }, String(u.start || "").slice(0, 10), String(u.finish || "").slice(0, 10), u.pct == null ? "" : String(u.pct), u.milnik ? "áno" : ""]) }];
  if (druh === "register") return [tab("Dátové požiadavky", obsah.poziadavky), tab("Hypotézy", obsah.hypotezy), tab("Riziká", obsah.rizika), tab("Otvorené body", obsah.body)].filter(h => h.riadky.length);
  if (druh === "md") return repMdHarky(obsah);
  if (druh === "stat") return repStatVstupHarky(obsah);
  return [tab(REP_DRUHY[druh] || "Záznamy", obsah.riadky)];
}
function repVstupyPouziteHtml(){
  const O = REP.cyklusObsah || {}, V = O.vstupy || {}, por = O.porovnanie || {};
  const riadok = (popis, id) => {
    const v = id && REP.vstupy.find(x => x.id === id);
    if (!v) return "";
    return '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line)"><div style="min-width:0"><b>' + esc(popis) + '</b><div class="csub" style="margin:0">' +
      esc(v.druh === "stat" ? repZdrojVerzie(v) : v.nazov_suboru) + " · nahraté " + esc(repCasText(v.nahrane)) + (repKtoMeno(v.nahral) ? " · " + esc(repKtoMeno(v.nahral)) : "") + " · " + esc(repProtokolText(v)) +
      (v.druh === "stat" && repStatSuboryVstupu(v).subory.length > 1 ? " · ⬇ stiahne naposledy nahratý súbor, staršie sú v histórii vstupu" : "") + '</div></div>' +
      '<div style="display:flex;gap:6px;align-items:center"><button class="aabtn" onclick="repVstupZobraz(\'' + esc(v.id) + '\')">Zobraziť</button>' +
      (v.povodny_velkost ? '<button class="aabtn" onclick="repStiahniPovodny(\'' + esc(v.id) + '\')">⬇ súbor</button>' : '<span class="csub" style="margin:0">pôvodný súbor nie je uložený</span>') + '</div></div>';
  };
  const h = Object.keys(REP_DRUHY).filter(d => d !== "zistenia").map(d => riadok(REP_DRUHY[d], V[d])).join("") +
    (por.plan && por.plan !== V.plan ? riadok("Plán na porovnanie (" + repPorovnaniePopis(por) + ")", por.plan) : "") + (por.register && por.register !== V.register ? riadok("Register na porovnanie (" + repPorovnaniePopis(por) + ")", por.register) : "");
  if (!h) return "";
  return '<div class="card" style="padding:10px 14px;margin:10px 0"><b>Súbory použité v tomto reporte</b><div class="csub" style="margin:2px 0 4px">Zobraziť ukáže výťah, ktorý appka zo súboru prečítala a z ktorého report počíta. ⬇ súbor stiahne pôvodný súbor tak, ako bol nahratý.</div>' + h + '</div>';
}
async function repVstupZobraz(id){
  try { REP.pracuje = "Načítavam vstup…"; repPrekresli(); await repNacitajVstup(id); REP.pracuje = ""; REP.vo = { id, harok: 0 }; }
  catch (e) { return repChyba(e, "Vstup sa nepodarilo načítať"); }
  repPrekresli();
}
function repVstupZavri(){ REP.vo = null; repVstupOknoKresli(); }
function repVstupHarok(i){ if (REP.vo) { REP.vo.harok = i; repVstupOknoKresli(); } }
function repVstupKlaves(e){ if (e.key === "Escape" && REP.vo) repVstupZavri(); }
function repVstupOknoHtml(v, obsah){
  const H = repVstupHarky(v.druh, obsah), i = Math.min(Math.max(0, REP.vo.harok || 0), Math.max(0, H.length - 1)), h = H[i], STROP = 3000;
  const td = b => (b && typeof b === "object" ? '<td style="padding:3px 8px 3px ' + (8 + 14 * Math.max(0, (b.uroven || 1) - 1)) + 'px;border-top:1px solid var(--line);' + (b.suhrn ? "font-weight:600" : "") + '">' + esc(b.t) + "</td>"
    : '<td style="padding:3px 8px;border-top:1px solid var(--line);vertical-align:top">' + esc(b) + "</td>");
  return '<div class="rep-ov-lista"><b>' + esc(REP_DRUHY[v.druh] || v.druh) + '</b><span class="csub" style="margin:0;flex:1;min-width:200px">' + esc(v.nazov_suboru) + " · nahraté " + esc(repCasText(v.nahrane)) + " · výťah, z ktorého report počíta</span>" +
    (v.povodny_velkost ? '<button class="aabtn" onclick="repStiahniPovodny(\'' + esc(v.id) + '\')">⬇ Pôvodný súbor</button>' : "") + '<button class="aabtn" onclick="repVstupZavri()">Zavrieť (Esc)</button></div>' +
    '<div class="rep-ov-telo">' + (H.length > 1 ? '<div style="display:flex;gap:6px;flex-wrap:wrap;max-width:1200px;margin:0 auto 10px">' + H.map((x, k) => '<button class="aabtn' + (k === i ? " pri" : "") + '" onclick="repVstupHarok(' + k + ')">' + esc(x.nazov) + "</button>").join("") + "</div>" : "") +
    (!h ? '<div class="aempty">Vstup je prázdny.</div>' : '<div class="card" style="padding:0;max-width:1200px;margin:0 auto;overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:12.5px"><thead><tr>' +
      h.stlpce.map(s => '<th style="text-align:left;padding:6px 8px;position:sticky;top:0;background:var(--card,#fff);border-bottom:2px solid var(--line)">' + esc(s) + "</th>").join("") + "</tr></thead><tbody>" +
      h.riadky.slice(0, STROP).map(r => "<tr>" + r.map(td).join("") + "</tr>").join("") + "</tbody></table>" +
      (h.riadky.length > STROP ? '<div class="csub" style="margin:6px 10px">Zobrazených je prvých ' + STROP + " z " + h.riadky.length + " riadkov — celý obsah je v pôvodnom súbore.</div>" : "") + "</div>") + "</div>";
}
// Okno žije na <body> ako náhľad reportu; mimo programu sa zatvorí samo.
function repVstupOknoKresli(){
  if (typeof document === "undefined") return;
  let el = document.getElementById("repVstupOkno");
  const v = REP.vo && REP.program ? REP.vstupy.find(x => x.id === REP.vo.id) : null, obsah = v ? REP.plany[v.id] : null;
  if (!v || !obsah) { REP.vo = null; if (el && el.parentNode) el.parentNode.removeChild(el); return; }
  repStyl();
  if (!REP._voKlaves && document.addEventListener) { document.addEventListener("keydown", repVstupKlaves); REP._voKlaves = true; }
  if (!el || !el.parentNode) { el = document.createElement("div"); el.id = "repVstupOkno"; el.className = "rep-ov"; document.body.appendChild(el); }
  el.innerHTML = repVstupOknoHtml(v, obsah);
}

// ═══════════════════════════════════════════════════════════════
//  R18 — Štatistiky (NAVRH_B2B_REPORTING §29, spec 159.24)
//
//  Druh vstupu „stat“: súbory XLSX s počtami (podania, notifikácie, čokoľvek,
//  čo sa dá spočítať). Nástroj nevie, ČO čísla znamenajú — hárok rozpozná
//  podľa TVARU a význam (krátke názvy, skupiny, snímky) nesie profil programu
//  (D12: typ je všeobecný, názov je údaj).
//    týždne   položka × týždeň   kontingenčná tabuľka s hlavičkou 31 32 33 …
//    rozmery  položka × rozmer   napr. položka × forma
//    dni      deň × miera        denný rad; viacriadková hlavička = položka × miera
//  Súčtové riadky a stĺpce súboru sa NEČÍTAJÚ ako dáta — report súčty ráta sám
//  a so súborom ich len porovná (kontrola „súčet nesedí“).
//  Vrstvy ako inde: import → model → snímky (view) → layout → zapisovače.
// ═══════════════════════════════════════════════════════════════

// ── R18.1 Import: mriežka hárku ─────────────────────────────────
const REP_STAT_SUCTY = ["celkovy sucet", "spolu", "sucet", "celkom", "total", "grand total", "suma"];
const REP_STAT_KALENDAR = ["tyzden", "den", "rok", "mesiac", "kvartal", "week", "day", "month", "year", "kw"];
function repStatJeSucet(v){ return typeof v === "string" && REP_STAT_SUCTY.includes(repNorm(v)); }
function repStatJeDen(v){ return !!v && typeof v === "object" && typeof v.d === "string"; }
// Číslo z bunky: aj text „1 234“ či „12,5“. Pomlčka a prázdna bunka číslo nie sú.
function repStatCislo(v){
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.replace(/\s/g, "").replace(",", ".");
  return s !== "" && /^-?\d+(\.\d+)?$/.test(s) ? +s : null;
}
function repStatJePomlcka(v){ return typeof v === "string" && ["-", "–", "—", "n/a", "x"].includes(v.trim().toLowerCase()); }
// Text „07.12.2026“ alebo ISO je deň; čokoľvek iné ostáva textom.
function repStatTextDatum(s){
  if (!/^\d{1,2}\s*\.\s*\d{1,2}\s*\.\s*\d{4}$/.test(s) && !/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
  return repDatumZBunky(s.length > 10 && s.charAt(4) === "-" ? s.slice(0, 10) : s).datum;
}
// Bunka mriežky = číslo | text | { d: "RRRR-MM-DD" } | null. Či je číslo dátum,
// hovorí FORMÁT bunky (zošit sa číta s cellNF) — počet 45 000 vyzerá ako
// sériové číslo dátumu a odhad podľa veľkosti by ho pokazil.
function repStatMriezka(X, ws){
  if (!ws || !ws["!ref"]) return [];
  const R = X.utils.decode_range(ws["!ref"]), M = [];
  const maxR = Math.min(R.e.r, R.s.r + 5000), maxC = Math.min(R.e.c, R.s.c + 400);
  const jeDatum = z => !!(z && X.SSF && X.SSF.is_date && X.SSF.is_date(String(z)));
  for (let r = R.s.r; r <= maxR; r++) {
    const riadok = [];
    for (let c = R.s.c; c <= maxC; c++) {
      const b = ws[X.utils.encode_cell({ r, c })];
      let v = null;
      if (b && b.v != null && b.v !== "") {
        if (b.v instanceof Date) { const d = repDatumZBunky(b.v).datum; v = d ? { d } : null; }
        else if (b.t === "n") v = jeDatum(b.z) && b.v > 1 ? { d: new Date(Math.floor(b.v - 25569) * REP_DEN).toISOString().slice(0, 10) } : b.v;
        else if (b.t === "s" || b.t === "str") { const s = String(b.v).replace(/\s+/g, " ").trim(); if (s) { const d = repStatTextDatum(s); v = d ? { d } : s; } }
      }
      riadok.push(v);
    }
    M.push(riadok);
  }
  return M;
}

// ── R18.2 Týždne (ISO 8601: týždeň začína pondelkom, 1. týždeň má 4. január) ──
function repStatIsoTyzden(iso){
  const ms = repMs(iso), dow = (new Date(ms).getUTCDay() + 6) % 7, stv = ms + (3 - dow) * REP_DEN;
  const rok = new Date(stv).getUTCFullYear(), j4 = Date.UTC(rok, 0, 4), j4dow = (new Date(j4).getUTCDay() + 6) % 7;
  return { rok, tyzden: 1 + Math.round((stv - (j4 + (3 - j4dow) * REP_DEN)) / (7 * REP_DEN)) };
}
function repStatTyzdenOd(rok, tyzden){
  const j4 = Date.UTC(rok, 0, 4), dow = (new Date(j4).getUTCDay() + 6) % 7;
  return new Date(j4 - dow * REP_DEN + (tyzden - 1) * 7 * REP_DEN).toISOString().slice(0, 10);
}
function repStatTyzdenKluc(rok, t){ return rok + "-W" + (t < 10 ? "0" : "") + t; }
function repStatTyzdenDna(iso){ const t = repStatIsoTyzden(iso); return repStatTyzdenKluc(t.rok, t.tyzden); }
function repStatJeTyzden(o){ return String(o).charAt(5) === "W"; }
function repStatObdobieOd(o){ return repStatJeTyzden(o) ? repStatTyzdenOd(+o.slice(0, 4), +o.slice(6)) : o; }
function repStatObdobieDo(o){ return repStatJeTyzden(o) ? repPlusDni(repStatObdobieOd(o), 6) : o; }
function repStatObdobiePopis(o){ return repStatJeTyzden(o) ? String(+o.slice(6)) : repDM(o); }
// Rozsah „1.8. - 9.12.2026“ z nadpisu hárku — z neho je „dáta do“ agregovanej tabuľky.
function repStatRozsahZTextu(t){
  const m = String(t || "").match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})?\s*[-–—]\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (!m) return null;
  const doD = repDatumZBunky(m[4] + "." + m[5] + "." + m[6]).datum;
  let odD = repDatumZBunky(m[1] + "." + m[2] + "." + (m[3] || m[6])).datum;
  if (odD && doD && odD > doD && !m[3]) odD = repDatumZBunky(m[1] + "." + m[2] + "." + (+m[6] - 1)).datum;
  return odD && doD && odD <= doD ? { od: odD, do: doD } : null;
}
function repStatNadpis(M, pred){
  for (let r = 0; r < Math.min(pred, M.length); r++) for (const v of M[r]) if (typeof v === "string" && v.length > 3) return v;
  return "";
}
function repStatStlpecMeno(c){ let s = ""; c++; while (c > 0) { s = String.fromCharCode(65 + (c - 1) % 26) + s; c = Math.floor((c - 1) / 26); } return s; }

// ── R18.3 Import: tabuľka z mriežky ─────────────────────────────
// Vráti { tabulka } alebo { dovod } (prečo sa hárok nedal prečítať).
// volby: { harok, subor, datum } — datum = dátum súboru (rok týždňov, „dáta do“
// tam, kde ich nepovie nadpis). Hodiny počítača sa tu nečítajú.
function repStatTabulka(M, volby){
  volby = volby || {};
  const C = M.reduce((a, r) => Math.max(a, r.length), 0);
  if (!M.length || !C) return { dovod: "prázdny hárok" };
  let dc = -1, dn = 0;
  for (let c = 0; c < Math.min(C, 6); c++) { let n = 0; for (const r of M) if (repStatJeDen(r[c])) n++; if (n > dn) { dn = n; dc = c; } }
  const v = dn >= 3 ? repStatDni(M, C, dc, volby) : repStatPivot(M, C, volby);
  if (v.tabulka) Object.assign(v.tabulka, { kluc: repNorm(volby.harok || "tabulka"), harok: volby.harok || "", subor: volby.subor || "" });
  return v;
}

// Denný rad: stĺpec s dátumami, nad dátami 1–3 riadky hlavičky.
function repStatDni(M, C, dc, volby){
  let r0 = 0; while (r0 < M.length && !repStatJeDen(M[r0][dc])) r0++;
  let h0 = r0; while (h0 > 0 && r0 - h0 < 3 && M[h0 - 1].some((v, c) => c !== dc && v != null)) h0--;
  if (h0 === r0) return { dovod: "denný rad bez hlavičky — nad dátumami chýba riadok s názvami stĺpcov" };
  const nadpis = repStatNadpis(M, h0);
  // úrovne hlavičky po stĺpcoch; prázdnu bunku vyššej úrovne dopĺňa bunka vľavo (zlúčené bunky)
  const U = r0 - h0, hl = [];
  for (let c = 0; c < C; c++) hl.push(c === dc ? null : Array.from({ length: U }, (_, u) => { const v = M[h0 + u][c]; return v == null ? "" : repStatJeDen(v) ? repDM(v.d) : String(v); }));
  const pouzite = Array.from({ length: U }, (_, u) => hl.some(h => h && h[u]));
  const drz = Array(U).fill("");
  for (let c = 0; c < C; c++) {
    const h = hl[c]; if (!h) continue;
    if (!h.some(Boolean)) continue;                              // stĺpec bez hlavičky sa nedopĺňa
    for (let u = 0; u < U; u++) {
      if (h[u]) { drz[u] = h[u]; for (let k = u + 1; k < U; k++) drz[k] = ""; }
      else if (u < U - 1 && drz[u]) h[u] = drz[u];
    }
  }
  // dni
  const dni = {}, poradie = [];
  let sucetRiadok = null, duplicity = 0;
  for (let r = r0; r < M.length; r++) {
    const b = M[r][dc];
    if (repStatJeDen(b)) { if (dni[b.d]) { dni[b.d].push(r); duplicity++; } else { dni[b.d] = [r]; poradie.push(b.d); } }
    else if (repStatJeSucet(b) || (b == null && M[r].some(repStatJeSucet))) sucetRiadok = r;
  }
  poradie.sort();
  const rady = [], slabe = [], suctyNesedia = [];
  let nespustene = 0, kandidati = 0;
  for (let c = 0; c < C; c++) {
    if (c === dc) continue;
    const h = hl[c].filter((t, u) => pouzite[u]), text = h.filter(Boolean);
    let cisel = 0, inych = 0, poml = 0;
    for (const d of poradie) for (const r of dni[d]) { const v = M[r][c]; if (v == null) continue; if (repStatCislo(v) != null) cisel++; else if (repStatJePomlcka(v)) poml++; else inych++; }
    if (!cisel && !poml && !inych) continue;
    if (text.length === 1 && REP_STAT_KALENDAR.includes(repNorm(text[0]))) continue;      // týždeň, deň v týždni — kalendár, nie miera
    kandidati++;
    if (!cisel || cisel / (cisel + inych) < 0.8) { if (cisel) slabe.push(text.join(" · ") || repStatStlpecMeno(c)); continue; }
    const p = text.length >= 2 ? text[0] : "", m = text.length >= 2 ? text.slice(1).join(" · ") : (text[0] || "stĺpec " + repStatStlpecMeno(c));
    const hod = poradie.map(d => { let s = null; for (const r of dni[d]) { const x = repStatCislo(M[r][c]); if (x != null) s = (s || 0) + x; else if (repStatJePomlcka(M[r][c])) nespustene++; } return s; });
    let meno = m, k = 2; while (rady.some(x => x.p === p && x.m === meno)) meno = m + " (" + (k++) + ")";
    rady.push({ p, m: meno, h: hod });
    if (sucetRiadok != null) { const zo = repStatCislo(M[sucetRiadok][c]), my = hod.reduce((a, x) => a + (x || 0), 0); if (zo != null && Math.abs(zo - my) > 0.5) suctyNesedia.push({ co: (p ? p + " · " : "") + meno, subor: zo, vypocet: my }); }
  }
  if (!rady.length) return { dovod: "pri dátumoch nie je stĺpec s číslami" };
  // rozsah = dni, v ktorých je aspoň jedno číslo (dopredu pripravené prázdne dni sa nerátajú)
  let od = null, doD = null;
  poradie.forEach((d, i) => { if (rady.some(x => x.h[i] != null)) { od = od || d; doD = d; } });
  return { tabulka: { tvar: "dni", zrno: "den", nadpis, obdobia: poradie, rady, od, do: doD, doZdroj: "data", nespustene, suctyNesedia: suctyNesedia.slice(0, 20), duplicity,
    slabe: kandidati > 0 && rady.length / kandidati < 0.5, vynechane: slabe.slice(0, 10) } };
}

// Kontingenčná tabuľka: stĺpec názvov, napravo čísla; hlavička = týždne alebo rozmery.
function repStatPivot(M, C, volby){
  const cislaZa = (r, c0) => M[r].some((v, c) => c > c0 && repStatCislo(v) != null);
  let c0 = -1;
  for (let c = 0; c < Math.min(C - 1, 6) && c0 < 0; c++) { let n = 0; for (let r = 0; r < M.length; r++) if (typeof M[r][c] === "string" && cislaZa(r, c)) n++; if (n >= 2) c0 = c; }
  if (c0 < 0) return { dovod: "nenašla sa tabuľka — čakám stĺpec názvov a napravo od neho čísla, alebo stĺpec s dátumami" };
  const jeRiadok = r => r < M.length && typeof M[r][c0] === "string" && cislaZa(r, c0);
  let s = 0; while (s < M.length && !(jeRiadok(s) && jeRiadok(s + 1))) s++;
  if (s >= M.length) return { dovod: "tabuľka má menej než dva riadky s číslami" };
  // prvý riadok behu je hlavička, keď nesie po sebe idúce čísla týždňov a nad ním hlavička nie je
  const cisla = M[s].map((v, c) => (c > c0 ? repStatCislo(v) : null)), ic = cisla.map((v, c) => (v != null ? c : -1)).filter(c => c >= 0);
  const poSebe = ic.length >= 2 && ic.every((c, i) => Number.isInteger(cisla[c]) && cisla[c] >= 1 && cisla[c] <= 53 && (i === 0 || cisla[c] === cisla[ic[i - 1]] + 1 || (cisla[c] === 1 && cisla[ic[i - 1]] >= 52)));
  const nad = s > 0 ? ic.filter(c => M[s - 1][c] != null).length : 0;
  let hr = s - 1;
  if (poSebe && nad * 2 <= ic.length) { hr = s; s++; }
  if (hr < 0 || !M[hr].some((v, c) => c > c0 && v != null)) return { dovod: "tabuľka nemá hlavičku — nad číslami chýba riadok s názvami stĺpcov" };
  const nadpis = repStatNadpis(M, hr), rozsah = repStatRozsahZTextu(nadpis);
  // stĺpce
  const stlpce = [];
  let kandidati = 0;
  for (let c = c0 + 1; c < C; c++) {
    const hv = M[hr][c], nazov = hv == null ? "" : repStatJeDen(hv) ? repDM(hv.d) : String(hv).trim();
    let cisel = 0, inych = 0;
    for (let r = s; r < M.length; r++) { if (M[r].every(v => v == null)) break; const v = M[r][c]; if (v == null) continue; if (repStatCislo(v) != null) cisel++; else if (!repStatJePomlcka(v)) inych++; }
    if (!nazov && !cisel) continue;
    kandidati++;
    if (!cisel || inych / (cisel + inych) > 0.1) continue;
    stlpce.push({ c, nazov: nazov || "stĺpec " + repStatStlpecMeno(c), sucet: repStatJeSucet(nazov) });
  }
  const datove = stlpce.filter(x => !x.sucet), sucC = stlpce.find(x => x.sucet);
  if (!datove.length) return { dovod: "tabuľka nemá stĺpec s číslami" };
  // riadky
  const polozky = [], index = {};
  let sucR = null, duplicity = 0, nespustene = 0;
  for (let r = s; r < M.length; r++) {
    if (M[r].every(v => v == null)) break;
    const n = M[r][c0];
    if (typeof n !== "string") continue;
    if (repStatJeSucet(n)) { sucR = r; continue; }
    const hod = datove.map(x => { const v = repStatCislo(M[r][x.c]); if (v == null && repStatJePomlcka(M[r][x.c])) nespustene++; return v; });
    const k = repNorm(n);
    if (index[k] != null) { duplicity++; const p = polozky[index[k]]; hod.forEach((v, i) => { if (v != null) p.h[i] = (p.h[i] || 0) + v; }); if (sucC && repStatCislo(M[r][sucC.c]) != null) p.zo = (p.zo || 0) + repStatCislo(M[r][sucC.c]); }
    else { index[k] = polozky.length; polozky.push({ p: n, h: hod, zo: sucC ? repStatCislo(M[r][sucC.c]) : null }); }
  }
  if (!polozky.length) return { dovod: "tabuľka nemá riadky s položkami" };
  // súčty súboru sa len porovnajú
  const suctyNesedia = [];
  for (const p of polozky) { const my = p.h.reduce((a, x) => a + (x || 0), 0); if (p.zo != null && Math.abs(p.zo - my) > 0.5) suctyNesedia.push({ co: p.p, subor: p.zo, vypocet: my }); }
  if (sucR != null) datove.forEach((x, i) => { const zo = repStatCislo(M[sucR][x.c]), my = polozky.reduce((a, p) => a + (p.h[i] || 0), 0); if (zo != null && Math.abs(zo - my) > 0.5) suctyNesedia.push({ co: "stĺpec " + x.nazov, subor: zo, vypocet: my }); });
  const tyzdne = datove.length >= 2 && datove.every(x => { const n = repStatCislo(x.nazov); return n != null && Number.isInteger(n) && n >= 1 && n <= 53; });
  const spol = { nadpis, nespustene, suctyNesedia: suctyNesedia.slice(0, 20), duplicity, slabe: kandidati > 0 && stlpce.length / kandidati < 0.5 };
  if (!tyzdne) return { tabulka: Object.assign({ tvar: "rozmery", zrno: null, obdobia: [], rady: polozky.flatMap(p => datove.map((x, i) => ({ p: p.p, m: x.nazov, h: p.h[i] }))),
    od: rozsah ? rozsah.od : null, do: rozsah ? rozsah.do : (volby.datum || null), doZdroj: rozsah ? "nadpis" : "subor" }, spol) };
  // rok týždňov: posledný stĺpec patrí k dátumu „dáta do“ (nadpis, inak dátum súboru), smerom späť sa rok pri zlome 1 → 52 zníži
  const ref = rozsah ? rozsah.do : volby.datum;
  if (!ref) return { dovod: "tabuľka po týždňoch: nedá sa určiť rok — v nadpise chýba rozsah dátumov a súbor nemá dátum" };
  const cis = datove.map(x => repStatCislo(x.nazov)), rt = repStatIsoTyzden(ref), roky = [];
  let rok = cis[cis.length - 1] > rt.tyzden + 1 ? rt.rok - 1 : rt.rok;
  for (let i = cis.length - 1; i >= 0; i--) { if (i < cis.length - 1 && cis[i] > cis[i + 1]) rok--; roky[i] = rok; }
  const obdobia = cis.map((t, i) => repStatTyzdenKluc(roky[i], t)), nedela = repStatObdobieDo(obdobia[obdobia.length - 1]);
  return { tabulka: Object.assign({ tvar: "tyzdne", zrno: "tyzden", obdobia, rady: polozky.map(p => ({ p: p.p, m: "", h: p.h })),
    od: rozsah ? rozsah.od : repStatObdobieOd(obdobia[0]), do: rozsah ? rozsah.do : (volby.datum && volby.datum < nedela ? volby.datum : nedela), doZdroj: rozsah ? "nadpis" : "subor" }, spol) };
}

// Celý zošit: každý viditeľný hárok je kandidát na tabuľku.
function repStatZZosita(X, wb, volby){
  volby = volby || {};
  const tabulky = [], preskocene = [], meta = (wb.Workbook && wb.Workbook.Sheets) || [];
  wb.SheetNames.slice(0, 40).forEach((meno, i) => {
    if (meta[i] && meta[i].Hidden) return;
    const v = repStatTabulka(repStatMriezka(X, wb.Sheets[meno]), { harok: meno, subor: volby.subor, datum: volby.datum });
    if (!v.tabulka) return preskocene.push({ harok: meno, dovod: v.dovod });
    const t = v.tabulka; let k = t.kluc, n = 2;
    while (tabulky.some(x => x.kluc === k)) k = t.kluc + " " + (n++);
    t.kluc = k; tabulky.push(t);
  });
  return { tabulky, preskocene };
}
function repStatZXlsx(X, data, volby){
  return repStatZZosita(X, X.read(data, { type: data instanceof ArrayBuffer ? "array" : "buffer", cellDates: false, cellNF: true }), volby);
}
// Viac súborov = jeden vstup: tabuľka s tým istým kľúčom (názov hárku) sa
// nahradí novšou, ostatné ostávajú. Report tak drží jedno id vstupu „stat“.
function repStatZluc(pred, novy){
  const T = pred && Array.isArray(pred.tabulky) ? pred.tabulky.slice() : [], nahradene = [], pridane = [];
  for (const t of novy.tabulky) {
    const i = T.findIndex(x => x.kluc === t.kluc);
    if (i >= 0) { nahradene.push({ kluc: t.kluc, harok: t.harok, subor: T[i].subor }); T[i] = t; } else { T.push(t); pridane.push(t.kluc); }
  }
  return { schema: 1, tabulky: T, nahradene, pridane };
}
// Hárok s rovnakým názvom v dvoch súboroch TEJ ISTEJ dávky: druhý by prvý ticho nahradil.
// (Rovnomenný hárok z minulého nahratia je zámer — novšia verzia toho istého súboru.)
function repStatKolizia(zlucene, subor, davkaSubory){
  const D = davkaSubory || [];
  return (zlucene.nahradene || []).filter(n => n.subor && n.subor !== subor && D.includes(n.subor)).map(n => ({ harok: n.harok, subor: n.subor }));
}
function repStatTabulkaPocty(t){
  const pol = new Set(t.rady.map(r => r.p).filter(Boolean)), mier = new Set(t.rady.map(r => r.m).filter(Boolean));
  return { kluc: t.kluc, harok: t.harok, subor: t.subor, tvar: t.tvar, poloziek: pol.size, mier: mier.size, obdobi: t.obdobia.length, od: t.od, do: t.do, nesedi: (t.suctyNesedia || []).length };
}
function repStatProtokol(vysl, zlucene, subor){
  return { stat: true, subor: subor || "", tabulky: vysl.tabulky.map(repStatTabulkaPocty), preskocene: vysl.preskocene.slice(0, 20), spolu: zlucene.tabulky.length, subory: repStatSubory(zlucene.tabulky),
    nahradene: zlucene.nahradene.length, pridane: zlucene.pridane.length, nesedi: vysl.tabulky.reduce((a, t) => a + (t.suctyNesedia || []).length, 0) };
}
// Vstup štatistík tvoria všetky nahraté súbory spolu (viac súborov = jeden vstup).
// Zoznam súborov a ich hárkov v poradí, v akom do vstupu prišli.
function repStatSubory(tabulky){
  const S = [];
  for (const t of tabulky || []) {
    const n = t.subor || "";
    let x = S.find(y => y.subor === n);
    if (!x) S.push(x = { subor: n, harky: [] });
    x.harky.push(t.harok || t.kluc || "");
  }
  return S;
}
// Súbory verzie vstupu: z protokolu (od XF), inak z načítaného výťahu, inak len
// posledný súbor — starší protokol ostatné nepozná (uplne = false).
function repStatSuboryVstupu(v){
  const p = (v && v.protokol) || {}, o = v && REP.plany && REP.plany[v.id];
  if (Array.isArray(p.subory) && p.subory.length) return { subory: p.subory, uplne: true };
  if (o && Array.isArray(o.tabulky) && o.tabulky.length) return { subory: repStatSubory(o.tabulky), uplne: true };
  const T = p.tabulky || [];
  return { subory: [{ subor: p.subor || (v && v.nazov_suboru) || "", harky: T.map(t => t.harok) }], uplne: !(p.spolu > T.length) };
}
// Názov verzie vstupu: jeden súbor menom, viac súborov vymenované — nie len posledný nahratý.
function repStatZdrojText(v){
  const S = repStatSuboryVstupu(v), n = S.subory.length;
  if (n > 1) return n + " " + repSk(n, "súbor", "súbory", "súborov") + ": " + S.subory.map(x => x.subor).join(" + ");
  return (S.subory[0] && S.subory[0].subor || (v && v.nazov_suboru) || "import") + (S.uplne ? "" : " + staršie súbory");
}
// Text tlačidla pri vstupe: štatistiky sa nahrávaním dopĺňajú, ostatné vstupy sa nahrádzajú novšou verziou.
function repNahratText(druh, ma){ return !ma ? "Nahrať" : druh === "stat" ? "Pridať alebo vymeniť súbor" : "Nahrať novší"; }
// Pod vstupom štatistík: z ktorých súborov sa skladá a že ďalší súbor sa pridáva, nie nahrádza.
function repStatSuboryHtml(v){
  if (!v) return '<div class="csub rep-stat-subory" style="margin:2px 0 0">Súborov môže byť viac (napr. každá oblasť štatistík zvlášť) — vyberte ich naraz alebo nahrajte jeden po druhom tým istým tlačidlom. Spoja sa do jedného vstupu.</div>';
  const S = repStatSuboryVstupu(v), n = S.subory.length;
  const zoz = S.subory.map(x => "<b>" + esc(x.subor) + "</b>" + (x.harky && x.harky.length ? " (" + esc(x.harky.join(", ")) + ")" : "")).join(" · ") + (S.uplne ? "" : " · a staršie súbory");
  return '<div class="csub rep-stat-subory" style="margin:2px 0 0">' + (n > 1 || !S.uplne ? "Vstup tvoria " + (S.uplne ? n + " " + repSk(n, "súbor", "súbory", "súborov") : "viaceré súbory") + ": " : "Vo vstupe je zatiaľ 1 súbor: ") + zoz +
    ". Ďalší súbor sa k " + (n > 1 || !S.uplne ? "nim" : "nemu") + " <b>pridá</b>, nenahradí " + (n > 1 || !S.uplne ? "ich" : "ho") + "; vymení sa len hárok s rovnakým názvom.</div>";
}
const REP_STAT_TVAR = { tyzdne: "po týždňoch", rozmery: "podľa rozmerov", dni: "po dňoch" };
function repStatTabulkaText(t){
  const k = [];
  if (t.poloziek) k.push(t.poloziek + " " + repSk(t.poloziek, "položka", "položky", "položiek"));
  if (t.mier) k.push(t.mier + " " + repSk(t.mier, "miera", "miery", "mier"));
  if (t.obdobi) k.push(t.obdobi + " " + (t.tvar === "tyzdne" ? repSk(t.obdobi, "týždeň", "týždne", "týždňov") : repSk(t.obdobi, "deň", "dni", "dní")));
  return t.harok + " (" + (REP_STAT_TVAR[t.tvar] || t.tvar) + (k.length ? ": " + k.join(" × ") : "") + (t.do ? ", do " + repDM(t.do) : "") + ")";
}
function repStatProtokolText(p){
  p = p || {};
  const T = p.tabulky || [], k = [T.length + " " + repSk(T.length, "tabuľka", "tabuľky", "tabuliek") + (T.length ? " — " + T.map(repStatTabulkaText).join("; ") : "")];
  if (p.nahradene) k.push(p.nahradene + "× nahradila staršiu");
  if (p.spolu > T.length) k.push("spolu vo vstupe " + p.spolu);
  if (p.nesedi) k.push(p.nesedi + "× nesedí súčet zo súboru");
  if ((p.kolizia || []).length) k.push("⚠ " + p.kolizia.map(x => "hárok „" + x.harok + "“ je aj v súbore " + x.subor).join("; ") + " — ostal len z tohto súboru; premenujte hárok v jednom z nich a nahrajte oba znova");
  if ((p.preskocene || []).length) k.push("neprečítané hárky: " + p.preskocene.map(x => x.harok).join(", "));
  return k.join(" · ");
}

// ── R18.4 Nastavenie štatistík (profil.statistiky) ───────────────
//   ciselnik  [{ zdroj, nazov, skupina, poradie }]   položky: zdrojový názov → krátky názov a skupina
//   miery     [{ zdroj, nazov }]                     premenovanie mier (stĺpcov)
//   snimky    [{ kluc, typ: prehlad|tabulka|rebricek, nazov, zap, tabulka, dlazdice, graf, … }]
//   vHlavnom  štatistiky idú aj do hlavného reportu (inak len do vlastného súboru)
// Rovnaký krátky názov zlučuje viac zdrojových položiek do jednej.
const REP_STAT_TYPY = { prehlad: "Prehľad (dlaždice, graf v čase, tabuľka)", tabulka: "Tabuľka položiek", rebricek: "Rebríček (dlaždice, pruhy, komentár)" };
const REP_STAT_UKAZ = { sucet: "Súčet", podiel: "Podiel v %", priemer: "Priemer na pracovný deň alebo týždeň", posledny: "Posledné úplné obdobie", trend: "Vývoj posledných týždňov v %", pocet: "Počet položiek" };
function repStatNastavenie(profil){ const S = profil && profil.statistiky; return S && Array.isArray(S.snimky) ? S : null; }
function repStatCiselnik(S){
  const pol = {}, mie = {};
  ((S && S.ciselnik) || []).forEach((x, i) => { if (x && x.zdroj) pol[repNorm(x.zdroj)] = { nazov: String(x.nazov || "").trim() || x.zdroj, skupina: String(x.skupina || "").trim(), poradie: Number.isFinite(+x.poradie) && x.poradie !== "" && x.poradie != null ? +x.poradie : 1000 + i }; });
  ((S && S.miery) || []).forEach(x => { if (x && x.zdroj && String(x.nazov || "").trim()) mie[repNorm(x.zdroj)] = String(x.nazov).trim(); });
  return { pol, mie, maPolozky: Object.keys(pol).length > 0 };
}

// ── R18.5 Model: tabuľky k dátumu rezu, s číselníkom ─────────────
// volby: { rez, jeSviatok }. Rez = „dáta do“ reportu: denná tabuľka sa oreže,
// týždeň po reze sa vynechá, týždeň, ktorý rez pretína, je označený ako neúplný.
function repStatModel(obsah, S, volby){
  volby = volby || {};
  const rez = volby.rez || null, Cis = repStatCiselnik(S), tabulky = {};
  for (const t of (obsah && obsah.tabulky) || []) {
    const dataDo = rez && t.do ? repMin(rez, t.do) : (t.do || rez);
    const idx = [], neuplne = [];
    t.obdobia.forEach((o, i) => {
      const od = repStatObdobieOd(o), doO = repStatObdobieDo(o);
      if (rez && od > rez) return;
      idx.push(i);
      if (repStatJeTyzden(o) && ((dataDo && doO > dataDo) || (t.od && od < t.od))) neuplne.push(o);
    });
    const obdobia = idx.map(i => t.obdobia[i]), mimo = [];
    const rady = t.rady.map(r => {
      const c = r.p ? Cis.pol[repNorm(r.p)] : null;
      if (r.p && Cis.maPolozky && !c && !mimo.includes(r.p)) mimo.push(r.p);
      const h = Array.isArray(r.h) ? idx.map(i => r.h[i]) : null;
      return { p: r.p, pn: c ? c.nazov : r.p, sk: c ? c.skupina : "", por: c ? c.poradie : 5000, m: r.m, mn: Cis.mie[repNorm(r.m)] || r.m, h,
        spolu: h ? h.reduce((a, x) => a + (x || 0), 0) : (r.h || 0), prazdny: h ? h.every(x => x == null) : r.h == null };
    });
    const Ag = repStatAgreguj(rady);
    tabulky[t.kluc] = { kluc: t.kluc, harok: t.harok, subor: t.subor, tvar: t.tvar, zrno: t.zrno, nadpis: t.nadpis, od: t.od, do: t.do, doZdroj: t.doZdroj, dataDo,
      obdobia, neuplne, rady, polozky: Ag.polozky, miery: Ag.miery, skupiny: Ag.skupiny, mimo, maSkupiny: Ag.maSkupiny, spolu: Ag.spolu,
      suctyNesedia: t.suctyNesedia || [], duplicity: t.duplicity || 0, nespustene: t.nespustene || 0, poReze: !!(rez && t.do && t.do > rez && t.tvar !== "dni") };
  }
  return { rez, tabulky, jeSviatok: volby.jeSviatok || null };
}
// Súčty radov po položkách, mierach a skupinách — jedno pravidlo pre celú tabuľku
// aj pre výber (snímka obmedzená na jednu mieru).
function repStatAgreguj(rady){
  const polozky = [], pi = {}, miery = [], mi = {}, skupiny = [], si = {};
  for (const r of rady) {
    if (r.mn && mi[r.mn] == null) { mi[r.mn] = miery.length; miery.push({ nazov: r.mn, spolu: 0 }); }
    if (r.mn) miery[mi[r.mn]].spolu += r.spolu;
    if (!r.pn) continue;
    if (pi[r.pn] == null) { pi[r.pn] = polozky.length; polozky.push({ nazov: r.pn, skupina: r.sk, poradie: r.por, zdroje: [], spolu: 0, podlaMier: {} }); }
    const p = polozky[pi[r.pn]];
    if (!p.zdroje.includes(r.p)) p.zdroje.push(r.p);
    p.spolu += r.spolu; p.podlaMier[r.mn] = (p.podlaMier[r.mn] || 0) + r.spolu;
  }
  polozky.sort((a, b) => a.poradie - b.poradie);
  for (const p of polozky) {
    const n = p.skupina || "";
    if (si[n] == null) { si[n] = skupiny.length; skupiny.push({ nazov: n, spolu: 0, podlaMier: {}, polozky: [] }); }
    const g = skupiny[si[n]]; g.spolu += p.spolu; g.polozky.push(p.nazov);
    for (const [m, x] of Object.entries(p.podlaMier)) g.podlaMier[m] = (g.podlaMier[m] || 0) + x;
  }
  return { polozky, miery, skupiny, maSkupiny: skupiny.some(g => g.nazov), spolu: rady.reduce((a, r) => a + r.spolu, 0) };
}
// Výber radov: { tabulka, miery?, polozky?, skupina? } — názvy zdrojové aj krátke.
function repStatVyber(M, v){
  const T = v && M.tabulky[v.tabulka];
  if (!T) return null;
  const norm = a => (Array.isArray(a) && a.length ? a.map(repNorm) : null), mie = norm(v.miery), pol = norm(v.polozky);
  return { T, rady: T.rady.filter(r => (!mie || mie.includes(repNorm(r.m)) || mie.includes(repNorm(r.mn))) && (!pol || pol.includes(repNorm(r.p)) || pol.includes(repNorm(r.pn))) && (v.skupina == null || v.skupina === "" || r.sk === v.skupina)) };
}
function repStatSucet(rady){ return rady.reduce((a, r) => a + r.spolu, 0); }
// Súčty výberu po obdobiach tabuľky.
function repStatRadCasu(T, rady){ return T.obdobia.map((o, i) => rady.reduce((a, r) => a + ((r.h && r.h[i]) || 0), 0)); }
function repStatJePracovny(iso, jeSviatok){ const d = new Date(repMs(iso)).getUTCDay(); return d !== 0 && d !== 6 && !(jeSviatok && jeSviatok(iso)); }
function repStatPct(cast, celok){ return celok ? Math.round(cast / celok * 1000) / 10 : null; }
function repStatPctText(p){ return p == null ? "—" : repAnCislo(p) + " %"; }
// Denný rad po týždňoch (graf v čase); týždeň je úplný, keď má všetkých 7 dní v rozsahu dát.
function repStatPoTyzdnoch(T, hodnoty){
  const out = [], ix = {};
  T.obdobia.forEach((o, i) => {
    const k = repStatJeTyzden(o) ? o : repStatTyzdenDna(o);
    if (ix[k] == null) { ix[k] = out.length; out.push({ o: k, v: hodnoty.map(() => 0), dni: 0 }); }
    const b = out[ix[k]]; b.dni++; hodnoty.forEach((h, s) => { b.v[s] += h[i] || 0; });
  });
  for (const b of out) b.neuplne = repStatJeTyzden(T.obdobia[0] || "") ? T.neuplne.includes(b.o) : (repStatObdobieOd(b.o) < (T.od || "") || repStatObdobieDo(b.o) > (T.dataDo || "9999"));
  return out;
}
function repStatRozsahText(T){ return T.od && T.dataDo ? repDM(T.od) + " – " + repDM(T.dataDo) + " " + T.dataDo.slice(0, 4) : T.dataDo ? "do " + repDMR(T.dataDo) : ""; }
// Jeden ukazovateľ (dlaždica): { popis, hodnota, cislo, sub, akcent }.
// d.pozn = vlastný text pod číslom (čo číslo znamená); d.aj = ďalšie výbery, ktoré sa
// k súčtu pripočítajú (tá istá veličina v inej tabuľke).
const REP_STAT_AKCENT = { sucet: "blue", podiel: "green", priemer: "amber", posledny: "blue", trend: "green", pocet: "textSec" };
const REP_STAT_TREND_TYZDNOV = 4;
function repStatUplneTyzdne(T, rady){ return repStatPoTyzdnoch(T, [repStatRadCasu(T, rady)]).filter(b => !b.neuplne); }
function repStatObdobieSlovom(T){
  const dm = x => (+x.slice(8, 10)) + ". " + (+x.slice(5, 7)) + ".";
  return T.od && T.dataDo ? "od " + (T.od.slice(0, 4) === T.dataDo.slice(0, 4) ? dm(T.od) : repDMR(T.od)) + " do " + repDMR(T.dataDo) : T.dataDo ? "do " + repDMR(T.dataDo) : "";
}
// spoločné obdobie viacerých tabuliek: od najskoršieho začiatku po najneskoršie „dáta do“
function repStatRozsahTabuliek(Ts){
  const od = Ts.map(t => t && t.od).filter(Boolean).sort(), dd = Ts.map(t => t && t.dataDo).filter(Boolean).sort();
  return { od: od.length === Ts.length ? od[0] : "", dataDo: dd.length ? dd[dd.length - 1] : "" };
}
function repStatAj(d){ return (Array.isArray(d && d.aj) ? d.aj : []).filter(x => x && x.tabulka); }
function repStatUkazovatel(M, d){
  d = d || {};
  const z = { popis: d.popis || REP_STAT_UKAZ[d.typ] || "Ukazovateľ", hodnota: "—", cislo: null, sub: "", akcent: d.akcent || REP_STAT_AKCENT[d.typ] || "blue" };
  const V = repStatVyber(M, d);
  if (!V) { z.sub = "tabuľka v súboroch nie je"; z.akcent = "textSec"; return z; }
  const T = V.T, s = repStatSucet(V.rady);
  if (!V.rady.length) { z.sub = "výber nemá dáta"; z.akcent = "textSec"; return z; }
  if (d.typ === "podiel") {
    const Z = repStatVyber(M, Object.assign({ tabulka: d.tabulka }, d.z || {})), c = Z ? repStatSucet(Z.rady) : 0;
    z.cislo = repStatPct(s, c); z.hodnota = repStatPctText(z.cislo); z.sub = repSuma(s) + " z " + repSuma(c);
  } else if (d.typ === "priemer") {
    if (T.tvar === "dni") {
      const h = repStatRadCasu(T, V.rady); let sum = 0, n = 0;
      T.obdobia.forEach((o, i) => { if (o >= (T.od || o) && o <= (T.dataDo || o) && repStatJePracovny(o, M.jeSviatok)) { sum += h[i]; n++; } });
      z.cislo = n ? Math.round(sum / n) : null; z.hodnota = z.cislo == null ? "—" : repSuma(z.cislo); z.sub = n ? "priemer za " + n + " pracovných dní" : "bez pracovných dní v dátach"; z.jednotka = "den";
    } else if (T.obdobia.length) {                                   // tabuľka po týždňoch: priemer na úplný týždeň
      const B = repStatUplneTyzdne(T, V.rady);
      if (!B.length) { z.sub = "žiadny úplný týždeň"; z.akcent = "textSec"; return z; }
      z.cislo = Math.round(B.reduce((a, b) => a + b.v[0], 0) / B.length); z.hodnota = repSuma(z.cislo); z.sub = "priemer na týždeň za " + B.length + " " + repSk(B.length, "úplný týždeň", "úplné týždne", "úplných týždňov"); z.jednotka = "tyzden";
    } else { z.sub = "potrebuje dáta v čase"; z.akcent = "textSec"; return z; }
  } else if (d.typ === "posledny") {
    if (!T.obdobia.length) { z.sub = "potrebuje dáta v čase"; z.akcent = "textSec"; return z; }
    const B = repStatUplneTyzdne(T, V.rady), a = B[B.length - 1], p = B[B.length - 2];
    if (!a) { z.sub = "žiadny úplný týždeň"; z.akcent = "textSec"; return z; }
    z.cislo = a.v[0]; z.hodnota = repSuma(a.v[0]);
    const zm = p && p.v[0] ? Math.round((a.v[0] - p.v[0]) / p.v[0] * 100) : null;
    z.sub = "týždeň " + repStatObdobiePopis(a.o) + (zm == null ? "" : " · " + (zm > 0 ? "+" : zm < 0 ? "−" : "") + Math.abs(zm) + " % oproti týždňu " + repStatObdobiePopis(p.o));
  } else if (d.typ === "trend") {                                    // vývoj: priemer posledných týždňov oproti rovnako dlhému obdobiu pred nimi
    const B = T.obdobia.length ? repStatUplneTyzdne(T, V.rady) : [], k = Math.min(REP_STAT_TREND_TYZDNOV, Math.floor(B.length / 2));
    if (!k) { z.sub = "potrebuje aspoň 2 úplné týždne"; z.akcent = "textSec"; return z; }
    const pr = a => Math.round(a.reduce((x, b) => x + b.v[0], 0) / a.length), teraz = pr(B.slice(-k)), pred = pr(B.slice(-2 * k, -k));
    z.cislo = pred ? Math.round((teraz - pred) / pred * 1000) / 10 : null;
    z.hodnota = z.cislo == null ? "—" : repStatZnamienko(z.cislo, repAnCislo(Math.abs(z.cislo))) + " %";
    z.tyzdnov = k; z.teraz = teraz; z.predtym = pred;
    z.sub = repSk(k, "posledný týždeň", "posledné " + k + " týždne", "posledných " + k + " týždňov") + " ⌀ " + repSuma(teraz) + " týždenne, predtým " + repSuma(pred);
    if (!d.akcent) z.akcent = z.cislo == null ? "textSec" : z.cislo >= 0 ? "green" : "amber";
  } else if (d.typ === "pocet") {
    const n = new Set(V.rady.filter(r => r.spolu > 0 && r.pn).map(r => r.pn)).size, vs = new Set(V.rady.filter(r => r.pn).map(r => r.pn)).size;
    z.cislo = n; z.hodnota = String(n); z.sub = "z " + vs + " " + repSk(vs, "položky", "položiek", "položiek") + " s nenulovou hodnotou";
  } else {
    let spolu = s, n = 1;
    for (const x of repStatAj(d)) { const X = repStatVyber(M, x); if (X) { spolu += repStatSucet(X.rady); n++; } }
    z.cislo = spolu; z.hodnota = repSuma(spolu);
    z.sub = n > 1 ? "spolu z " + n + " tabuliek" + (T.dataDo ? " do " + repDMR(T.dataDo) : "") : (repStatObdobieSlovom(T) ? "spolu " + repStatObdobieSlovom(T) : "");
  }
  if (d.pozn && String(d.pozn).trim()) z.sub = String(d.pozn).trim();
  if (d.suhrn) z.suhrn = true;                                       // dlaždica ide aj na stranu Súhrn
  return z;
}

// ── R18.6 Návrh nastavenia zo súborov ────────────────────────────
// Z tvaru tabuliek: čo patrí k sebe, ide na jednu snímku. Doterajší číselník
// ostáva, nové položky sa doplnia na koniec.
//   · tabuľka po týždňoch + tabuľka tých istých položiek podľa rozmerov (+ denný
//     rad s tým istým súčtom) = jeden prehľad: spolu, podiely rozmerov, priemer, vývoj
//   · denný rad s jednou mierou „základ“ a skupinou mier pod spoločnou hlavičkou
//     = pomer (z koľkých koľko, a ako) + vývoj skupiny po týždňoch
//   · denný rad bez položiek s tromi a viac mierami = lievik (každá miera oproti prvej)
// Názov veličiny: z nadpisu nad tabuľkou (text pred prvou číslicou), inak názov hárku.
function repStatNazovTabulky(t){
  let n = String((t && t.nadpis) || "").split(/[0-9(]/)[0].split(/\s+/).join(" ").trim();
  const i = n.toLowerCase().indexOf(" podľa "); if (i > 0) n = n.slice(0, i).trim();
  while (n && "-–—:,.".includes(n.charAt(n.length - 1))) n = n.slice(0, -1).trim();
  if (n.length < 3 || n.length > 40) return (t && (t.harok || t.kluc)) || "Štatistiky";
  return n === n.toUpperCase() ? n.charAt(0) + n.slice(1).toLowerCase() : n;
}
function repStatSucetZdroja(t){ return (t.rady || []).reduce((a, r) => a + (Array.isArray(r.h) ? r.h.reduce((x, y) => x + (y || 0), 0) : (r.h || 0)), 0); }
function repStatPrepojenia(T){
  const pol = t => new Set(t.rady.map(r => r.p).filter(Boolean).map(repNorm)), mie = t => [...new Set(t.rady.map(r => r.m).filter(Boolean))];
  const out = {}, obsadene = new Set();
  for (const w of T) {
    if (w.tvar !== "tyzdne") continue;
    const P = pol(w); if (!P.size) continue;
    const r = T.find(x => x.tvar === "rozmery" && !obsadene.has(x.kluc) && mie(x).length >= 2 && mie(x).length <= 4 && [...P].filter(p => pol(x).has(p)).length >= P.size * 0.8) || null;
    const s = repStatSucetZdroja(w);
    const d = T.find(x => x.tvar === "dni" && !obsadene.has(x.kluc) && !pol(x).size && mie(x).length <= 1 && s > 0 && Math.abs(repStatSucetZdroja(x) - s) <= s * 0.02) || null;
    if (r) obsadene.add(r.kluc); if (d) obsadene.add(d.kluc);
    out[w.kluc] = { rozmery: r, dni: d };
  }
  return { podla: out, obsadene };
}
// Miery denného radu: jedna samostatná („základ“) a skupina pod spoločnou hlavičkou („SENT · KSK“).
function repStatSkupinaMier(mie){
  const sam = mie.filter(m => !m.includes(" · ")), sk = {};
  for (const m of mie) if (m.includes(" · ")) { const p = m.split(" · ")[0]; (sk[p] = sk[p] || []).push(m); }
  const k = Object.keys(sk);
  return sam.length === 1 && k.length === 1 && sk[k[0]].length >= 2 ? { zaklad: sam[0], casti: sk[k[0]], nazov: k[0] } : null;
}
function repStatNavrh(obsah, pred){
  const T = (obsah && obsah.tabulky) || [], S = { vHlavnom: !pred || pred.vHlavnom !== false, ciselnik: ((pred && pred.ciselnik) || []).map(x => Object.assign({}, x)), miery: ((pred && pred.miery) || []).map(x => Object.assign({}, x)), snimky: [] };
  const mam = new Set(S.ciselnik.map(x => repNorm(x.zdroj))), mamM = new Set(S.miery.map(x => repNorm(x.zdroj)));
  for (const t of T) for (const r of t.rady) {
    if (r.p && !mam.has(repNorm(r.p))) { mam.add(repNorm(r.p)); S.ciselnik.push({ zdroj: r.p, nazov: r.p, skupina: "", poradie: S.ciselnik.length + 1 }); }
    if (r.m && !mamM.has(repNorm(r.m))) { mamM.add(repNorm(r.m)); S.miery.push({ zdroj: r.m, nazov: r.m }); }
  }
  let n = 0;
  const kluc = () => "s" + (++n), P = repStatPrepojenia(T), kratko = m => (m.includes(" · ") ? m.split(" · ").slice(1).join(" · ") : m);
  const snimka = x => S.snimky.push(Object.assign({ kluc: kluc(), zap: true }, x));
  const cas = (t, m1, pri) => [Object.assign({ popis: "Priemer na " + (t.tvar === "dni" ? "pracovný deň" : "týždeň") + pri, typ: "priemer", tabulka: t.kluc }, m1), Object.assign({ popis: "Posledný úplný týždeň" + pri, typ: "posledny", tabulka: t.kluc }, m1), Object.assign({ popis: "Vývoj — posledné týždne" + pri, typ: "trend", tabulka: t.kluc }, m1)];
  for (const t of T) {
    if (P.obsadene.has(t.kluc)) continue;                             // tabuľka je súčasťou prehľadu inej
    const pol = new Set(t.rady.map(r => r.p).filter(Boolean)).size, mie = [...new Set(t.rady.map(r => r.m).filter(Boolean))], nz = repStatNazovTabulky(t), L = P.podla[t.kluc];
    if (L && (L.rozmery || L.dni)) {
      const R = L.rozmery, D = L.dni, mr = R ? [...new Set(R.rady.map(r => r.m).filter(Boolean))] : [];
      const dl = [{ popis: nz + " — spolu", typ: "sucet", tabulka: t.kluc, suhrn: true }].concat(mr.slice(0, 2).map((m, i) => ({ popis: "Podiel — " + m, typ: "podiel", tabulka: R.kluc, miery: [m], akcent: "f" + i })))
        .concat([D ? { popis: "Priemer na pracovný deň", typ: "priemer", tabulka: D.kluc } : { popis: "Priemer na týždeň", typ: "priemer", tabulka: t.kluc }, { popis: "Vývoj — posledné týždne", typ: "trend", tabulka: t.kluc }]);
      snimka({ typ: "prehlad", nazov: nz + " — prehľad", tabulka: t.kluc, dlazdice: dl.slice(0, 5), graf: R ? { rozdel: R.kluc } : {}, tabulkaVedla: R ? R.kluc : t.kluc });
      snimka({ typ: "tabulka", nazov: nz + " — podľa položiek", tabulka: R ? R.kluc : t.kluc });
      continue;
    }
    const G = t.tvar === "dni" ? repStatSkupinaMier(mie) : null;
    if (G) {                                                          // pomer: z koľkých koľko a ako
      const m1 = { miery: G.casti };
      snimka({ typ: "rebricek", nazov: nz + " — " + G.zaklad + " a " + G.nazov, tabulka: t.kluc, miery: G.casti, zaklad: [G.zaklad], castiNazov: G.nazov, podla: pol ? "polozky" : "miery", max: 12,
        dlazdice: [{ popis: G.zaklad, typ: "sucet", tabulka: t.kluc, miery: [G.zaklad] }, { popis: G.nazov + " — spolu", typ: "sucet", tabulka: t.kluc, miery: G.casti }, { popis: "Podiel " + G.nazov, typ: "podiel", tabulka: t.kluc, miery: G.casti, z: { miery: [G.zaklad] }, suhrn: true }]
          .concat(G.casti.slice(0, 2).map((m, i) => ({ popis: G.nazov + " — " + kratko(m), typ: "sucet", tabulka: t.kluc, miery: [m], akcent: "f" + i }))) });
      snimka(Object.assign({ typ: "prehlad", nazov: nz + " — " + G.nazov + " po týždňoch", tabulka: t.kluc, graf: { poMierach: G.casti.length <= 4 }, tabulkaVedla: pol ? t.kluc : "",
        dlazdice: [{ popis: G.nazov + " — spolu", typ: "sucet", tabulka: t.kluc, miery: G.casti, suhrn: true }].concat(cas(t, m1, "")) }, m1));
      continue;
    }
    if (t.tvar === "dni" && !pol && mie.length >= 3) {                // lievik: každá miera oproti prvej
      const m1 = { miery: [mie[0]] };
      snimka({ typ: "rebricek", nazov: nz + " — miery oproti „" + mie[0] + "“", tabulka: t.kluc, miery: mie.slice(1), zaklad: [mie[0]], podla: "miery", max: 12,
        dlazdice: mie.slice(0, 5).map((m, i) => Object.assign({ popis: m, typ: "sucet", tabulka: t.kluc, miery: [m] }, i ? {} : { suhrn: true })) });
      snimka(Object.assign({ typ: "prehlad", nazov: nz + " — vývoj: " + mie[0], tabulka: t.kluc, graf: {}, tabulkaVedla: "",
        dlazdice: [{ popis: mie[0], typ: "sucet", tabulka: t.kluc, miery: [mie[0]] }].concat(cas(t, m1, "")) }, m1));
      continue;
    }
    // Miery kontingenčnej tabuľky delia celok (súčet má zmysel); miery denného radu sú
    // rôzne veličiny (prišlo / odoslané) — snímka sa drží jednej, prvej.
    const jedna = t.tvar === "dni" && mie.length >= 2 ? [mie[0]] : null, m1 = jedna ? { miery: jedna } : {}, pri = jedna ? " — " + mie[0] : "";
    const dl = jedna ? mie.slice(0, 2).map((m, i) => Object.assign({ popis: m, typ: "sucet", tabulka: t.kluc, miery: [m] }, i ? {} : { suhrn: true })) : [{ popis: nz + " — spolu", typ: "sucet", tabulka: t.kluc, suhrn: true }];
    if (t.obdobia.length) for (const d of cas(t, m1, pri)) dl.push(d);
    if (!jedna && mie.length >= 2 && mie.length <= 3 && pol) for (const m of mie.slice(0, 2)) dl.push({ popis: "Podiel — " + m, typ: "podiel", tabulka: t.kluc, miery: [m] });
    if (pol) dl.push(Object.assign({ popis: "Položky s hodnotou", typ: "pocet", tabulka: t.kluc }, m1));
    if (t.obdobia.length) snimka(Object.assign({ typ: "prehlad", nazov: nz + " — vývoj", tabulka: t.kluc, dlazdice: dl.slice(0, 5),
      graf: { poMierach: !jedna && mie.length >= 2 && mie.length <= 4 }, tabulkaVedla: pol > 0 ? t.kluc : "" }, m1));
    if (pol && t.tvar !== "dni") snimka({ typ: "tabulka", nazov: nz + " — položky", tabulka: t.kluc });
    if (pol && t.tvar !== "tyzdne") snimka(Object.assign({ typ: "rebricek", nazov: nz + " — rebríček" + pri, tabulka: t.kluc, dlazdice: t.obdobia.length ? [] : dl.slice(0, 5), podla: "polozky", max: 12 }, m1));
  }
  if (pred && Array.isArray(pred.snimky) && pred.snimky.length) S.snimky = pred.snimky.map(x => JSON.parse(JSON.stringify(x)));   // zloženie snímok, ktoré už niekto nastavil, návrh neprepíše
  return S;
}
function repStatNovyKluc(S){ let n = 1; while ((S.snimky || []).some(x => x.kluc === "s" + n)) n++; return "s" + n; }

// ── R18.7 Kontrola dát ──────────────────────────────────────────
// Len nad tabuľkami, ktoré niektorá zapnutá snímka používa.
function repStatPouziteTabulky(S){
  const k = new Set();
  for (const s of (S && S.snimky) || []) {
    if (s.zap === false) continue;
    if (s.tabulka) k.add(s.tabulka);
    if (s.typ === "prehlad" && s.graf && s.graf.rozdel) k.add(s.graf.rozdel);
    if (s.typ === "rebricek") for (const x of repStatAj(s)) k.add(x.tabulka);
    for (const d of s.dlazdice || []) { if (d.tabulka) k.add(d.tabulka); for (const x of repStatAj(d)) k.add(x.tabulka); }
  }
  return k;
}
function repStatKontroly(M, S, obsah){
  const K = [], pouzite = repStatPouziteTabulky(S), pridaj = (uroven, kod, text) => K.push({ uroven, kod, text });
  for (const k of pouzite) if (!M.tabulky[k]) pridaj("chyba", "TABULKA_CHYBA", "Snímka štatistík čaká tabuľku „" + k + "“, ktorá v nahratých súboroch nie je — nahrajte súbor s týmto hárkom alebo snímku upravte v Nastavení.");
  const T = [...pouzite].map(k => M.tabulky[k]).filter(Boolean);
  for (const t of T) {
    for (const x of t.suctyNesedia.slice(0, 5)) pridaj("upozornenie", "SUCET", "„" + t.harok + "“: súčet v súbore pri „" + x.co + "“ je " + repSuma(x.subor) + ", z riadkov vychádza " + repSuma(x.vypocet) + " — report počíta s riadkami.");
    if (t.suctyNesedia.length > 5) pridaj("upozornenie", "SUCET", "„" + t.harok + "“: nesedí ďalších " + (t.suctyNesedia.length - 5) + " súčtov zo súboru.");
    if (t.mimo.length) pridaj("upozornenie", "MIMO_CISELNIKA", "„" + t.harok + "“: " + t.mimo.length + " " + repSk(t.mimo.length, "položka nie je", "položky nie sú", "položiek nie je") + " v číselníku (" + t.mimo.slice(0, 4).map(x => "„" + x + "“").join(", ") + (t.mimo.length > 4 ? ", …" : "") + ") — idú pod zdrojovým názvom a bez skupiny.");
    if (t.poReze) pridaj("upozornenie", "DATA_PO_REZE", "„" + t.harok + "“ nesie súčty do " + repDMR(t.do) + ", report je k " + repDMR(M.rez) + " — " + (t.tvar === "tyzdne" ? "týždne po dátume reportu sú vynechané, posledný týždeň ale nesie aj dni po ňom." : "táto tabuľka sa orezať nedá, čísla sú za celé obdobie súboru."));
    if (M.rez && t.do && t.do < M.rez) pridaj("info", "DATA_STARSIE", "„" + t.harok + "“ má dáta len do " + repDMR(t.do) + " (report je k " + repDMR(M.rez) + ").");
    const kraj = t.neuplne.filter(o => o === t.obdobia[t.obdobia.length - 1] || o === t.obdobia[0]);
    if (kraj.length) pridaj("info", "NEUPLNY_TYZDEN", "„" + t.harok + "“: " + repSk(kraj.length, "týždeň ", "týždne ", "týždne ") + kraj.map(repStatObdobiePopis).join(" a ") + " " + repSk(kraj.length, "nie je úplný", "nie sú úplné", "nie sú úplné") + " — v súčtoch " + repSk(kraj.length, "je", "sú", "sú") + ", v grafe v čase nie.");
    if (t.duplicity) pridaj("info", "DUPLICITY", "„" + t.harok + "“: " + t.duplicity + "× sa opakuje ten istý riadok (položka alebo deň) — hodnoty sú sčítané.");
  }
  const doD = [...new Set(T.map(t => t.dataDo).filter(Boolean))].sort();
  if (doD.length > 1) pridaj("upozornenie", "DATA_DO", "Tabuľky štatistík nemajú rovnaké „dáta do“: " + T.filter(t => t.dataDo).map(t => "„" + t.harok + "“ " + repDM(t.dataDo)).join(", ") + " — súčty z nich nie sú za to isté obdobie.");
  if (obsah && !(obsah.tabulky || []).length) pridaj("chyba", "BEZ_TABULIEK", "Vstup štatistík neobsahuje žiadnu tabuľku.");
  return K;
}

// ── R18.8 Snímky štatistík (view): všetko spočítané TU, layout len kreslí ──
// Graf v čase: stĺpce po týždňoch (denný rad sa sčíta do týždňov), neúplné
// krajné týždne sa nekreslia a snímka to povie.
// graf.rozdel = kľúč tabuľky tých istých položiek podľa rozmerov (bez času): stĺpec
// týždňa sa rozdelí podielmi rozmerov každej položky za celé obdobie. Je to
// prepočet, nie meranie — snímka to pod grafom povie.
function repStatRozdelenie(M, V, kluc){
  const R = kluc ? M.tabulky[kluc] : null;
  if (!R || R.obdobia.length || R.miery.length < 2 || R.miery.length > 4 || !(R.spolu > 0)) return null;
  const mena = R.miery.map(m => m.nazov), cel = R.miery.map(m => m.spolu / R.spolu), pod = {};
  for (const p of R.polozky) if (p.spolu > 0) pod[p.nazov] = mena.map(m => (p.podlaMier[m] || 0) / p.spolu);
  const hod = mena.map(() => V.T.obdobia.map(() => 0));
  for (const r of V.rady) { if (!r.h) continue; const k = pod[r.pn] || cel; r.h.forEach((x, i) => { if (x) k.forEach((q, s) => { hod[s][i] += x * q; }); }); }
  return { mena, hod, tabulka: R };
}
// Spoločná predpona názvov mier ide preč: „SENT · KSK“, „SENT · SMS“ → „KSK“, „SMS“.
function repStatKratkeMiery(mena){
  const p = mena.map(m => (m.includes(" · ") ? m.split(" · ")[0] : null));
  return mena.length >= 2 && p[0] && p.every(x => x === p[0]) ? mena.map(m => m.split(" · ").slice(1).join(" · ")) : mena.slice();
}
function repStatGrafCasu(M, d){
  const g = d.graf || {}, V = repStatVyber(M, { tabulka: d.tabulka, miery: d.miery });
  if (!V || !V.T.obdobia.length) return null;
  const T = V.T, mena = [...new Set(V.rady.map(r => r.mn).filter(Boolean))];
  const roz = repStatRozdelenie(M, V, g.rozdel), poMierach = !roz && !!g.poMierach && mena.length >= 2 && mena.length <= 4;
  const serie = roz ? roz.mena : poMierach ? repStatKratkeMiery(mena) : ["Spolu"];
  const hod = roz ? roz.hod : poMierach ? mena.map(m => repStatRadCasu(T, V.rady.filter(r => r.mn === m))) : [repStatRadCasu(T, V.rady)];
  let B = repStatPoTyzdnoch(T, hod);
  if (roz) for (const b of B) {                                       // celé čísla, súčet týždňa ostáva
    let z = Math.round(b.v.reduce((a, x) => a + x, 0));
    b.v = b.v.map((x, s) => { const y = s === b.v.length - 1 ? z : Math.min(z, Math.round(x)); z -= y; return y; });
  }
  const von = [];
  while (B.length && B[B.length - 1].neuplne) von.unshift(B.pop().o);
  while (B.length && B[0].neuplne) von.push(B.shift().o);
  von.sort();
  const skratene = B.length > 30; if (skratene) B = B.slice(B.length - 30);
  const body = B.map(b => ({ popis: repStatObdobiePopis(b.o), o: b.o, v: b.v, spolu: b.v.reduce((a, x) => a + x, 0) }));
  return { nazov: g.nazov || "Vývoj po týždňoch", os: "týždeň", serie, body, prepocet: !!roz,
    priemer: body.length >= 2 ? Math.round(body.reduce((a, b) => a + b.spolu, 0) / body.length) : null,
    poznamka: [von.length ? "bez " + repSk(von.length, "neúplného týždňa ", "neúplných týždňov ", "neúplných týždňov ") + von.map(repStatObdobiePopis).join(" a ") : "", skratene ? "posledných 30 týždňov" : "",
      roz ? "rozdelenie týždňov je prepočet z podielov položiek za celé obdobie" : ""].filter(Boolean).join(" · ") };
}
// Automatický komentár snímky s vývojom: koľko spolu a odkedy, z čoho sa to skladá,
// priemer, posledné týždne oproti predošlým a najsilnejší týždeň. Úsudok ho prepíše.
function repStatKomentarCasu(M, d, G){
  const V = repStatVyber(M, { tabulka: d.tabulka, miery: d.miery });
  if (!V || !V.rady.length) return "Výber nemá dáta.";
  const T = V.T, s = repStatSucet(V.rady), ob = repStatObdobieSlovom(T), r = ["Spolu " + repSuma(s) + (ob ? " " + ob : "") + "."];
  const R = d.graf && d.graf.rozdel ? M.tabulky[d.graf.rozdel] : null, casti = R && R.spolu > 0 && R.miery.length >= 2 ? R.miery.map(m => ({ nazov: m.nazov, spolu: m.spolu, z: R.spolu }))
    : G && G.serie.length > 1 && !G.prepocet ? repStatAgreguj(V.rady).miery.map((m, i) => ({ nazov: G.serie[i] || m.nazov, spolu: m.spolu, z: s })) : [];
  if (casti.length) r.push("Z toho " + casti.slice().sort((a, b) => b.spolu - a.spolu).map(c => c.nazov + " " + repSuma(c.spolu) + " (" + repStatPctText(repStatPct(c.spolu, c.z)) + ")").join(", ") + ".");
  const pd = (d.dlazdice || []).map(x => repStatDlazdicaDef(d, x)).find(x => x.typ === "priemer"), pr = repStatUkazovatel(M, pd || { typ: "priemer", tabulka: d.tabulka, miery: d.miery });
  if (pr.cislo != null) r.push("Priemerne " + pr.hodnota + (pr.jednotka === "tyzden" ? " za týždeň" : " za pracovný deň") + ".");
  const tr = repStatUkazovatel(M, { typ: "trend", tabulka: d.tabulka, miery: d.miery });
  if (tr.cislo != null) r.push(repSk(tr.tyzdnov, "Posledný týždeň", "Posledné " + tr.tyzdnov + " týždne", "Posledných " + tr.tyzdnov + " týždňov") + ": ⌀ " + repSuma(tr.teraz) + " týždenne, predtým " + repSuma(tr.predtym) + " (" + tr.hodnota + ").");
  if (G && G.body.length >= 3) { const m = G.body.reduce((a, b) => (b.spolu > a.spolu ? b : a)); r.push("Najviac v " + m.popis + ". týždni: " + repSuma(m.spolu) + "."); }
  return r.join("\n");
}
// zmena = tabuľka nesie stĺpec „Zmena“ oproti minulému reportu (etapa 2).
function repStatStlpceTabulky(Ag, zmena){
  const mie = Ag.miery.length >= 2 && Ag.miery.length <= 3 ? Ag.miery.map(m => m.nazov) : [];
  const k = 2 + mie.length + (zmena ? 1 : 0), nw = Math.min(0.17, 0.6 / k);
  const kr = repStatKratkeMiery(mie);
  return { mie, stlpce: [{ n: "", w: 1 - k * nw }, { n: "Spolu", w: nw, align: "r" }].concat(mie.map((m, i) => ({ n: kr[i], w: nw, align: "r" }))).concat([{ n: "Podiel", w: nw, align: "r" }]).concat(zmena ? [{ n: "Zmena", w: nw, align: "r" }] : []) };
}
// zm: undefined = tabuľka stĺpec Zmena nemá; inak { pred, d } alebo null (riadok bez porovnania).
function repStatRiadok(Ag, mie, nazov, spolu, podlaMier, typ, zm){
  return { typ, b: [nazov, repSuma(spolu)].concat(mie.map(m => repSuma((podlaMier || {})[m] || 0))).concat([repStatPctText(repStatPct(spolu, Ag.spolu))]).concat(zm === undefined ? [] : [repStatZmenaText(zm)]) };
}
function repStatRiadokSpolu(Ag, mie, zm){ const pm = {}; for (const m of Ag.miery) pm[m.nazov] = m.spolu; return repStatRiadok(Ag, mie, "Spolu", Ag.spolu, pm, "spolu", zm); }
// Tabuľka vedľa grafu: skupiny (bez skupín položky), najviac `max` riadkov + Ostatné + Spolu.
function repStatTabulkaSkupin(M, vyber, max, zv){
  const V = repStatVyber(M, vyber);
  if (!V) return null;
  const Ag = repStatAgreguj(V.rady), S = repStatStlpceTabulky(Ag, !!zv), mapa = zv ? (Ag.maSkupiny ? zv.skupiny : zv.polozky) : null, zm = k => (mapa ? (repStatMa(mapa, k) ? mapa[k] : null) : undefined);
  const zdroj = Ag.maSkupiny ? Ag.skupiny.map(g => ({ kluc: g.nazov, nazov: g.nazov || "Bez skupiny", spolu: g.spolu, podlaMier: g.podlaMier })) : Ag.polozky.slice().sort((a, b) => b.spolu - a.spolu).map(p => ({ kluc: p.nazov, nazov: p.nazov, spolu: p.spolu, podlaMier: p.podlaMier }));
  const hlava = zdroj.slice(0, max), zvysok = zdroj.slice(max), riadky = hlava.map(x => repStatRiadok(Ag, S.mie, x.nazov, x.spolu, x.podlaMier, "polozka", zm(x.kluc)));
  if (zvysok.length) { const pm = {}; for (const x of zvysok) for (const [m, v] of Object.entries(x.podlaMier || {})) pm[m] = (pm[m] || 0) + v; riadky.push(repStatRiadok(Ag, S.mie, "Ostatné (" + zvysok.length + ")", zvysok.reduce((a, x) => a + x.spolu, 0), pm, "polozka", mapa ? repStatZmenaSucet(mapa, zvysok.map(x => x.kluc)) : undefined)); }
  riadky.push(repStatRiadokSpolu(Ag, S.mie, zv ? zv.spolu : undefined));
  S.stlpce[0].n = Ag.maSkupiny ? "Skupina" : "Položka";
  return { nazov: Ag.maSkupiny ? "Podľa skupín" : "Podľa položiek", stlpce: S.stlpce, riadky, zdroj: V.T.harok };
}
// Tabuľka položiek s medzisúčtami skupín.
function repStatTabulkaPoloziek(M, vyber, zv){
  const V = repStatVyber(M, vyber);
  if (!V) return null;
  const Ag = repStatAgreguj(V.rady), S = repStatStlpceTabulky(Ag, !!zv), riadky = [], pol = n => Ag.polozky.find(p => p.nazov === n);
  const zm = (mapa, k) => (zv ? (repStatMa(mapa, k) ? mapa[k] : null) : undefined);
  for (const g of Ag.skupiny) {
    if (Ag.maSkupiny) riadky.push(repStatRiadok(Ag, S.mie, g.nazov || "Bez skupiny", g.spolu, g.podlaMier, "skupina", zm(zv && zv.skupiny, g.nazov)));
    for (const n of g.polozky) { const p = pol(n); riadky.push(repStatRiadok(Ag, S.mie, p.nazov, p.spolu, p.podlaMier, "polozka", zm(zv && zv.polozky, p.nazov))); }
  }
  riadky.push(repStatRiadokSpolu(Ag, S.mie, zv ? zv.spolu : undefined));
  S.stlpce[0].n = "Položka";
  return { stlpce: S.stlpce, riadky, odsadit: Ag.maSkupiny };
}
// Rebríček: pruhy podľa položiek, skupín alebo mier — zostupne, zvyšok ako Ostatné.
// zmV = zmeny výberu oproti minulému reportu (repStatZmenyVyberu) a od = jeho stav ku dňu.
// Farba pruhu: položky podľa skupiny z číselníka (legenda), skupiny a miery každá vlastnou.
// d.zaklad = miera, ku ktorej sa ostatné pomeriavajú (prijaté → z toho odoslané): repStatPomer.
function repStatRebricek(M, d, zmV, od){
  if (Array.isArray(d.zaklad) && d.zaklad.length) return repStatPomer(M, d);
  const V = repStatVyber(M, { tabulka: d.tabulka, miery: d.miery });
  if (!V) return null;
  const podla = d.podla === "skupiny" || d.podla === "miery" ? d.podla : "polozky", suc = {};
  for (const r of V.rady) { const k = podla === "miery" ? r.mn : podla === "skupiny" ? (r.sk || "Bez skupiny") : r.pn; if (!k) continue; suc[k] = (suc[k] || 0) + r.spolu; }
  // d.aj = pruhy z iných tabuliek: { nazov, skupina?, tabulka, miery? } — tá istá veličina, ktorú súbory vedú zvlášť
  const ajSk = {}, ajT = [V.T];
  for (const x of repStatAj(d)) { const X = repStatVyber(M, { tabulka: x.tabulka, miery: x.miery, polozky: x.polozky }), k = String(x.nazov || "").trim(); if (!X || !k) continue; ajT.push(X.T); const n = podla === "skupiny" ? (x.skupina || "Bez skupiny") : k; suc[n] = (suc[n] || 0) + repStatSucet(X.rady); ajSk[k] = x.skupina || ""; }
  const vs = Object.entries(suc).map(([nazov, v]) => ({ nazov, v })).sort((a, b) => b.v - a.v || a.nazov.localeCompare(b.nazov, "sk"));
  const spolu = vs.reduce((a, x) => a + x.v, 0), max = Math.max(3, Math.min(14, +d.max || 12));
  let zmena = null;
  if (zmV) {
    const mapa = podla === "miery" ? zmV.miery : podla === "skupiny" ? zmV.skupiny : zmV.polozky, kl = n => (podla === "skupiny" && n === "Bez skupiny" && !repStatMa(mapa, n) ? "" : n);
    for (const x of vs) { const z = repStatMa(mapa, kl(x.nazov)) ? mapa[kl(x.nazov)] : null; if (!z) continue; x.d = z.d; if (z.pred == null) x.nove = true; }
    const sD = (a, b) => b.d - a.d || a.nazov.localeCompare(b.nazov, "sk");
    zmena = { od, spolu: zmV.spolu, rast: vs.filter(x => x.d > 0 && !x.nove).sort(sD).map(x => ({ nazov: x.nazov, d: x.d })), nove: vs.filter(x => x.nove && x.v > 0).map(x => x.nazov), pokles: vs.filter(x => x.d < 0).sort((a, b) => sD(b, a)).map(x => ({ nazov: x.nazov, d: x.d })) };
  }
  const kr = vs.some(x => x.v) ? vs.filter(x => x.v) : vs;           // položka bez záznamu pruh nemá — spočíta ju komentár
  const pruhy = kr.slice(0, kr.length > max ? max - 1 : max), zv = kr.slice(pruhy.length);
  if (zv.length) pruhy.push({ nazov: "Ostatné (" + zv.length + ")", v: zv.reduce((a, x) => a + x.v, 0), ostatne: true });
  for (const p of pruhy) p.pct = repStatPct(p.v, spolu);
  let legenda = null;
  if (podla === "polozky") {
    const sk = Object.assign({}, ajSk); for (const r of V.rady) if (r.pn) sk[r.pn] = r.sk || "";
    const gs = [...new Set(pruhy.filter(p => !p.ostatne).map(p => sk[p.nazov] || ""))];
    if (gs.length >= 2) { legenda = gs.map((g, i) => ({ nazov: g || "Bez skupiny", f: i })); for (const p of pruhy) if (!p.ostatne) p.f = gs.indexOf(sk[p.nazov] || ""); }
  } else pruhy.forEach((p, i) => { if (!p.ostatne) p.f = i; });
  return { nazov: { polozky: "Podľa položiek", skupiny: "Podľa skupín", miery: "Podľa mier" }[podla], podla, pruhy, spolu, pocet: vs.length, nulove: vs.filter(x => !x.v).length, zmena, legenda, obdobie: repStatObdobieSlovom(repStatRozsahTabuliek(ajT)) };
}
// Pomer: základ (d.zaklad — napr. prijaté) a z neho časti (d.miery — napr. odoslané podľa
// kanála). Po položkách alebo skupinách: pruh = základ, v ňom farebne časti. podla „miery“
// (alebo tabuľka bez položiek) = lievik: základ a každá miera v % z neho.
function repStatPomer(M, d){
  const VZ = repStatVyber(M, { tabulka: d.tabulka, miery: d.zaklad }), VC = repStatVyber(M, { tabulka: d.tabulka, miery: d.miery });
  if (!VZ || !VC) return null;
  const zn = new Set(VZ.rady.map(r => r.mn)), cr = VC.rady.filter(r => !zn.has(r.mn));          // základ nie je svojou časťou
  const mena = [...new Set(cr.map(r => r.mn).filter(Boolean))], kr = repStatKratkeMiery(mena), zaklad = repStatSucet(VZ.rady), spolu = repStatSucet(cr);
  const zNazov = [...zn].filter(Boolean).join(" + ") || "Základ", sm = m => repStatSucet(cr.filter(r => r.mn === m)), max = Math.max(3, Math.min(14, +d.max || 12));
  const casti = mena.map((m, i) => ({ nazov: kr[i], plny: m, spolu: sm(m) })), spol = mena.length >= 2 && mena[0].includes(" · ") && kr[0] !== mena[0] ? mena[0].split(" · ")[0] : "";
  const z = { pomer: true, spolu, zaklad: { nazov: zNazov, spolu: zaklad }, casti, castiNazov: String(d.castiNazov || "").trim() || spol, zmena: null, legenda: null, obdobie: repStatObdobieSlovom(VZ.T) };
  const podla = d.podla === "skupiny" ? "skupiny" : "polozky", kl = r => (podla === "skupiny" ? (r.pn ? r.sk || "Bez skupiny" : "") : r.pn), R = {};
  const riadok = k => R[k] || (R[k] = { nazov: k, zaklad: 0, v: 0, casti: mena.map(() => 0) });
  if (d.podla !== "miery") {
    for (const r of VZ.rady) { const k = kl(r); if (k) riadok(k).zaklad += r.spolu; }
    for (const r of cr) { const k = kl(r); if (!k) continue; const x = riadok(k); x.v += r.spolu; x.casti[mena.indexOf(r.mn)] += r.spolu; }
  }
  const vsetky = Object.values(R), vs = vsetky.filter(x => x.zaklad || x.v).sort((a, b) => b.zaklad - a.zaklad || b.v - a.v || a.nazov.localeCompare(b.nazov, "sk"));
  if (!vsetky.length) {                                                   // lievik
    const pruhy = [{ nazov: zNazov, v: zaklad, pct: null, jeZaklad: true }].concat(casti.map((c, i) => ({ nazov: c.plny, v: c.spolu, pct: repStatPct(c.spolu, zaklad), f: i })));
    return Object.assign(z, { nazov: "V pomere k „" + zNazov + "“", podla: "miery", lievik: true, pruhy, pocet: mena.length, nulove: 0 });
  }
  const pruhy = vs.slice(0, vs.length > max ? max - 1 : max), zv = vs.slice(pruhy.length);
  if (zv.length) pruhy.push({ nazov: "Ostatné (" + zv.length + ")", ostatne: true, zaklad: zv.reduce((a, x) => a + x.zaklad, 0), v: zv.reduce((a, x) => a + x.v, 0), casti: mena.map((m, i) => zv.reduce((a, x) => a + x.casti[i], 0)) });
  for (const p of pruhy) p.pct = repStatPct(p.v, p.zaklad);
  return Object.assign(z, { nazov: zNazov + " a z toho " + (z.castiNazov || "časti") + " — " + (podla === "skupiny" ? "podľa skupín" : "podľa položiek"), podla, pruhy, pocet: vs.length, nulove: vsetky.length - vs.length });
}
// Automatický komentár rebríčka — veta z čísel; úsudok ho prepíše vlastným textom.
function repStatKomentarPomer(G){
  const Z = G.zaklad, r = [Z.nazov + ": " + repSuma(Z.spolu) + (G.obdobie ? " " + G.obdobie : "") + "."], pct = (a, b) => repStatPctText(repStatPct(a, b));
  if (G.lievik) { for (const p of G.pruhy.filter(x => !x.jeZaklad).slice(0, 5)) r.push(p.nazov + ": " + repSuma(p.v) + " — " + repStatPctText(p.pct) + " z „" + Z.nazov + "“."); return r.join("\n"); }
  r.push((G.castiNazov || "Z toho") + " spolu " + repSuma(G.spolu) + " — " + pct(G.spolu, Z.spolu) + " z „" + Z.nazov + "“.");
  const c = G.casti.filter(x => x.spolu > 0).sort((a, b) => b.spolu - a.spolu);
  if (c.length >= 2) r.push("Rozdelenie: " + c.map(x => x.nazov + " " + repSuma(x.spolu) + " (" + pct(x.spolu, G.spolu) + ")").join(", ") + ".");
  const p = G.pruhy.filter(x => !x.ostatne && x.zaklad > 0 && x.pct != null).slice().sort((a, b) => b.pct - a.pct || b.zaklad - a.zaklad);
  const veta = x => x.nazov + " — " + repStatPctText(x.pct) + " (" + repSuma(x.v) + " z " + repSuma(x.zaklad) + ")";
  if (p.length >= 2) { r.push("Najvyšší podiel: " + veta(p[0]) + "."); r.push("Najnižší podiel: " + veta(p[p.length - 1]) + "."); }
  if (G.nulove) r.push(G.nulove + " " + repSk(G.nulove, "riadok", "riadky", "riadkov") + " bez záznamu.");
  return r.join("\n");
}
function repStatKomentar(G){
  if (G && G.pomer) return repStatKomentarPomer(G);
  if (!G || !G.pruhy.length || !G.spolu) return "Výber nemá dáta.";
  const J = { polozky: ["položka", "položky", "položiek"], skupiny: ["skupina", "skupiny", "skupín"], miery: ["miera", "miery", "mier"] }[G.podla] || ["riadok", "riadky", "riadkov"];
  const p = G.pruhy.filter(x => !x.ostatne), r = ["Spolu " + repSuma(G.spolu) + (G.obdobie ? " " + G.obdobie : "") + " — " + G.pocet + " " + repSk(G.pocet, J[0], J[1], J[2]) + "."];
  if (p[0]) r.push("Najviac: " + p[0].nazov + " — " + repSuma(p[0].v) + " (" + repStatPctText(p[0].pct) + ").");
  if (p.length >= 4) r.push("Prvé tri tvoria " + repStatPctText(repStatPct(p[0].v + p[1].v + p[2].v, G.spolu)) + " celku.");
  const Z = G.zmena;
  if (Z) {                                                           // etapa 2: čo sa zmenilo od minulého reportu
    const kedy = "Od reportu k " + repDMR(Z.od), pct = Z.spolu.pred ? Math.round(Z.spolu.d / Z.spolu.pred * 1000) / 10 : null, cis = x => repSuma(Math.abs(x));
    r.push(Z.spolu.d ? kedy + ": " + repStatZnamienko(Z.spolu.d, cis(Z.spolu.d)) + (pct == null ? "" : " (" + repStatZnamienko(Z.spolu.d, repAnCislo(Math.abs(pct))) + " %)") + "." : kedy + " bez zmeny.");
    if (Z.rast.length) r.push("Najviac pribudlo: " + Z.rast.slice(0, 3).map(x => x.nazov + " (+" + cis(x.d) + ")").join(", ") + ".");
    if (Z.nove.length) r.push("Nové oproti minulému reportu: " + Z.nove.slice(0, 3).join(", ") + (Z.nove.length > 3 ? " a ďalšie " + (Z.nove.length - 3) : "") + ".");
    if (Z.pokles.length) r.push("Menej než minule: " + Z.pokles.slice(0, 2).map(x => x.nazov + " (−" + cis(x.d) + ")").join(", ") + ".");
  }
  if (G.nulove) r.push(G.nulove + " " + repSk(G.nulove, J[0], J[1], J[2]) + " bez záznamu.");
  return r.join("\n");
}
function repStatSoZmenou(u, dz){ if (dz) { u.zmena = dz.text; u.delta = dz.d; u.pred = dz.pred; } return u; }
function repStatSnimky(stat, usudok, vybrane, vHlavnom){
  const M = stat.model, S = stat.nastavenie, kom = (((usudok || {}).stat) || {}).komentare || {}, out = [], Z = stat.zmeny || null;
  const vH = vHlavnom == null ? S.vHlavnom !== false : !!vHlavnom;
  for (const d of repStatZapnuteSnimky(S)) {
    const kluc = "stat:" + d.kluc, T = M.tabulky[d.tabulka], zd = (Z && Z.dlazdice[d.kluc]) || [], zv = (Z && Z.vybery[d.kluc]) || {};
    const z = { kluc, typ: { prehlad: "statPrehlad", tabulka: "statTabulka", rebricek: "statRebricek" }[d.typ], nazov: d.nazov || "Štatistiky", zahrnuta: vybrane(kluc), balik: "statistiky", vHlavnom: vH, statKluc: d.kluc,
      dataDo: T ? T.dataDo : M.rez, zdroj: T ? "Zdroj: " + T.subor + " · hárok " + T.harok + ((d.miery || []).length ? " · " + d.miery.join(", ") : "") : "", chyba: T ? "" : "Tabuľka „" + (d.tabulka || "?") + "“ v nahratých súboroch nie je — snímka nemá z čoho počítať." };
    const ajT = d.typ === "rebricek" ? repStatAj(d).map(x => M.tabulky[x.tabulka]).filter(Boolean) : [];
    if (T && ajT.length) { z.dataDo = repStatRozsahTabuliek([T].concat(ajT)).dataDo || z.dataDo; z.zdroj += " · " + [...new Set(ajT.map(t => t.subor + " · hárok " + t.harok))].join(" · "); }
    z.dlazdice = (d.dlazdice || []).slice(0, 5).map((x, j) => repStatSoZmenou(repStatUkazovatel(M, repStatDlazdicaDef(d, x)), zd[j]));
    // blok „Čo čísla hovoria“: text z úsudku, inak automatický z čísel (komentarAuto = čo by tam bolo bez úsudku)
    const ruc = String(kom[d.kluc] || "").trim(), komentar = auto => { z.komentarAuto = auto; z.komentar = ruc ? { text: ruc, zdroj: "rucne" } : { text: auto, zdroj: "auto" }; };
    if (T && d.typ === "prehlad") { z.graf = repStatGrafCasu(M, d); z.tabulka = d.tabulkaVedla ? repStatTabulkaSkupin(M, { tabulka: d.tabulkaVedla, miery: d.tabulkaVedla === d.tabulka ? d.miery : null }, 12, zv.vedla) : null; if (z.graf) komentar(repStatKomentarCasu(M, d, z.graf)); }
    if (T && d.typ === "tabulka") z.tabulka = repStatTabulkaPoloziek(M, { tabulka: d.tabulka, miery: d.miery }, zv.hlavny);
    if (T && d.typ === "rebricek") { z.graf = repStatRebricek(M, d, zv.hlavny, Z && Z.pred.stavKuDnu); komentar(repStatKomentar(z.graf)); }
    // pod čiarou: proti čomu je „zmena“ — len keď ju snímka naozaj nesie
    if (Z && z.zdroj && (zd.some(Boolean) || (d.typ === "prehlad" ? zv.vedla : zv.hlavny))) z.zdroj += " · zmena = oproti reportu k " + repDMR(Z.pred.stavKuDnu);
    out.push(z);
  }
  if (stat.trend && stat.trend.riadky.length) out.push(repStatVyvojSnimka(stat, vybrane("stat:vyvoj"), vH));
  return out;
}
// Strana „Vývoj ukazovateľov“: stĺpec = report (starší → tento), riadok = ukazovateľ snímky.
function repStatVyvojSnimka(stat, zahrnuta, vHlavnom){
  const t = stat.trend, Z = stat.zmeny || null, n = t.body.length, ip = t.body.findIndex(b => b.pred), k = n + (ip >= 0 ? 1 : 0), nw = Math.min(0.12, 0.62 / k);
  const roky = new Set(t.body.map(b => b.stavKuDnu.slice(0, 4))).size > 1, riadky = [];
  const stlpce = [{ n: "Ukazovateľ", w: 1 - nw * k }].concat(t.body.map(b => ({ n: b.teraz ? "Teraz" : roky ? repDMR(b.stavKuDnu) : repDM(b.stavKuDnu), w: nw, align: "r" }))).concat(ip >= 0 ? [{ n: "Zmena", w: nw, align: "r" }] : []);
  let sn = null;
  for (const r of t.riadky) {
    if (r.snimka !== sn) { sn = r.snimka; riadky.push({ typ: "skupina", b: [r.snimkaNazov || "Štatistiky"] }); }
    const dz = ip >= 0 && !(Z && Z.neporovna[r.tabulka]) ? repStatDelta(r.typ, r.hodnoty[n - 1].cislo, r.hodnoty[ip].cislo) : null;
    riadky.push({ typ: "polozka", delta: dz ? dz.d : null, b: [r.popis].concat(r.hodnoty.map(h => h.text)).concat(ip >= 0 ? [dz ? dz.text : "—"] : []) });
  }
  return { kluc: "stat:vyvoj", typ: "statTabulka", nazov: "Vývoj ukazovateľov", zahrnuta, balik: "statistiky", vHlavnom, statKluc: "vyvoj", dataDo: stat.rez, chyba: "", dlazdice: [], vyvoj: true,
    zdroj: "Každý stĺpec je ten istý výpočet nad dátami svojho reportu, k jeho „Dáta do“" + (ip >= 0 ? " · zmena = tento report oproti reportu k " + repDMR(t.body[ip].stavKuDnu) : ""),
    tabulka: { stlpce, riadky, odsadit: true, jedenStlpec: true } };
}
// Kontext štatistík cyklu: model k dátumu rezu, kontroly a nastavenie. Bez
// vlastného nastavenia v profile ide automatický návrh zo súborov.
// volby.body = minulé reporty so štatistikami (etapa 2, repStatBodyCyklu); volby.cache
// = pamäť modelov bodov medzi prekresleniami.
function repStatKontext(obsah, profil, usudok, stavKuDnu, jeSviatok, volby){
  if (!obsah || !Array.isArray(obsah.tabulky)) return null;
  const vlastne = repStatNastavenie(profil), S = vlastne || repStatNavrh(obsah, profil && profil.statistiky);
  const rez = repDatum((((usudok || {}).stat) || {}).do) || stavKuDnu || null;
  const model = repStatModel(obsah, S, { rez, jeSviatok });
  const kontroly = repStatKontroly(model, S, obsah);
  const out = { model, nastavenie: S, kontroly, auto: !vlastne, rez };
  const B = repStatBody(S, (volby && volby.body) || [], stavKuDnu, rez, jeSviatok, (volby && volby.cache) || null), pred = B.body.find(b => b.pred) || null;
  if (pred) { out.zmeny = repStatZmeny(model, S, pred); for (const k of repStatKontrolyZmien(model, out.zmeny)) kontroly.push(k); }
  else if (B.zlyPred) kontroly.push({ uroven: "upozornenie", kod: "POROVNANIE_DATUM", text: "Report k " + repDMR(B.zlyPred.stavKuDnu) + " mal štatistiky s dátami do " + repDMR(B.zlyPred.rez) + ", tento ich má do " + repDMR(rez) + " — zmeny od minulého reportu sa nepočítajú. Skontrolujte „Dáta do“ v úsudku." });
  if (B.body.length) { const stl = B.body.slice(-REP_STAT_BODOV); if (pred && !stl.includes(pred)) stl[0] = pred; out.trend = repStatVyvoj(model, S, stl, stavKuDnu); }
  if (!vlastne) kontroly.unshift({ uroven: "info", kod: "AUTO", text: "Štatistiky idú podľa automatického návrhu zo súborov — krátke názvy, skupiny a zloženie snímok upravíte v Nastavení → Štatistiky." });
  return out;
}
// Dlaždica štatistík na strane Prehľad: odkaz na ukazovateľ snímky (bez druhej definície).
function repStatKpi(k, stat){
  const z = { typ: "stat", popis: k.popis || "Štatistika", hodnota: "—", sub: "report nemá štatistické dáta", pct: null, akcent: "textSec" };
  if (!stat) return z;
  const s = (stat.nastavenie.snimky || []).find(x => x.kluc === k.snimka), d = s && (s.dlazdice || []).find(x => x.popis === k.ukaz);
  if (!d) { z.sub = "ukazovateľ v nastavení štatistík nie je"; return z; }
  const u = repStatSoZmenou(repStatUkazovatel(stat.model, repStatDlazdicaDef(s, d)), stat.zmeny && (stat.zmeny.dlazdice[s.kluc] || [])[s.dlazdice.indexOf(d)]);
  return Object.assign(z, { popis: k.popis || u.popis, hodnota: u.hodnota, sub: u.sub, akcent: u.akcent }, u.zmena ? { zmena: u.zmena } : {});
}
function repStatKpiKandidati(S){
  const out = [];
  for (const s of (S && S.snimky) || []) if (s.zap !== false) for (const d of s.dlazdice || []) if (d.popis && !out.some(x => x.snimka === s.kluc && x.ukaz === d.popis)) out.push({ typ: "stat", snimka: s.kluc, ukaz: d.popis, popis: "Štatistiky: " + d.popis });
  return out;
}

// ── R18.12 Etapa 2: porovnanie s minulým reportom a vývoj po reportoch ──
// Bod (minulý report) = TEN ISTÝ repStatModel nad vstupom toho reportu, k jeho
// „dáta do“ a s dnešným nastavením. Porovnanie modely len odčíta — vlastné
// pravidlo súčtu nemá a mať nesmie. Do kontextu (a do snímky uzavretého reportu)
// idú len odvodené čísla, modely bodov nie.
// bod: { id, obsah, rez, stavKuDnu, popis, tenIsty, pred }
//   tenIsty = bod číta ten istý vstup ako tento report (nový súbor medzitým neprišiel)
//   pred    = bod, proti ktorému sa ráta „zmena“ (report vybraný na porovnanie)
const REP_STAT_BODOV = 5;                                         // stĺpcov minulých reportov na strane Vývoj
function repStatZapnuteSnimky(S){ return ((S && S.snimky) || []).filter(d => d && d.zap !== false && REP_STAT_TYPY[d.typ]); }
function repStatDlazdicaDef(s, d){ return Object.assign({ tabulka: s.tabulka }, d); }
function repStatDefKluc(def){ return JSON.stringify([def.typ || "sucet", def.tabulka || "", def.miery || null, def.polozky || null, def.skupina || null, def.z || null, repStatAj(def).length ? def.aj : null]); }
function repStatMa(o, k){ return Object.prototype.hasOwnProperty.call(o, k); }
function repStatBody(S, body, stavKuDnu, rez, jeSviatok, cache){
  const out = [];
  let zlyPred = null;
  for (const b of body.slice().sort((x, y) => (x.stavKuDnu < y.stavKuDnu ? -1 : 1))) {
    if (!b || !b.obsah || !Array.isArray(b.obsah.tabulky) || !b.stavKuDnu || (stavKuDnu && b.stavKuDnu >= stavKuDnu)) continue;
    const r = b.rez || b.stavKuDnu;
    if (rez && r >= rez) { if (b.pred) zlyPred = { stavKuDnu: b.stavKuDnu, rez: r }; continue; }   // bod s dátami do rovnakého alebo neskoršieho dňa nie je „minule“
    const k = b.id ? b.id + "|" + r : null;
    const model = (k && cache && cache[k]) || repStatModel(b.obsah, S, { rez: r, jeSviatok });
    if (k && cache) cache[k] = model;
    out.push({ stavKuDnu: b.stavKuDnu, rez: r, popis: b.popis || "", tenIsty: !!b.tenIsty, pred: !!b.pred, model });
  }
  return { body: out, zlyPred };
}
function repStatZnamienko(d, text){ return (d > 0 ? "+" : d < 0 ? "−" : "") + text; }
// Zmena ukazovateľa: podiel v percentuálnych bodoch, ostatné v počte.
function repStatDelta(typ, teraz, pred){
  if (teraz == null || pred == null) return null;
  if (typ === "podiel" || typ === "trend") { const d = Math.round((teraz - pred) * 10) / 10; return { pred, d, text: d ? repStatZnamienko(d, repAnCislo(Math.abs(d)) + " p. b.") : "bez zmeny" }; }
  const d = teraz - pred;
  return { pred, d, pct: pred ? Math.round(d / pred * 1000) / 10 : null, text: d ? repStatZnamienko(d, repSuma(Math.abs(d))) : "bez zmeny" };
}
function repStatZmenaText(z){ return !z ? "" : z.pred == null ? "nové" : z.d ? repStatZnamienko(z.d, repSuma(Math.abs(z.d))) : "0"; }
function repStatZaciatok(T){ return T.od || (T.obdobia.length ? repStatObdobieOd(T.obdobia[0]) : null); }
// Prečo sa tabuľka s bodom nedá porovnať (null = dá): bod ju nemá, alebo mal dáta
// od iného dňa — rozdiel súčtov by potom nebol prírastok medzi reportmi.
function repStatNeporovna(Tt, Tp){
  if (!Tp) return { dovod: "nova" };
  const a = repStatZaciatok(Tt), b = repStatZaciatok(Tp);
  return a && b && a !== b ? { dovod: "rozsah", od: a, odPred: b } : null;
}
// Zmeny výberu po položkách, skupinách a mierach: názov → { pred, d }; pred null =
// bod položku nemal. Súčty oboch strán ráta repStatAgreguj.
function repStatZmenyVyberu(Mt, Mp, vyber){
  const Vt = repStatVyber(Mt, vyber), Vp = repStatVyber(Mp, vyber);
  if (!Vt || !Vp || repStatNeporovna(Vt.T, Vp.T)) return null;
  const At = repStatAgreguj(Vt.rady), Ap = repStatAgreguj(Vp.rady);
  const mapa = (a, b) => { const pm = {}, o = {}; for (const x of b) pm[x.nazov] = x.spolu; for (const x of a) o[x.nazov] = { pred: repStatMa(pm, x.nazov) ? pm[x.nazov] : null, d: x.spolu - (repStatMa(pm, x.nazov) ? pm[x.nazov] : 0) }; return o; };
  return { polozky: mapa(At.polozky, Ap.polozky), skupiny: mapa(At.skupiny, Ap.skupiny), miery: mapa(At.miery, Ap.miery), spolu: { pred: Ap.spolu, d: At.spolu - Ap.spolu } };
}
function repStatZmenaSucet(mapa, nazvy){
  let pred = null, d = 0, n = 0;
  for (const k of nazvy) { if (!repStatMa(mapa, k)) continue; const z = mapa[k]; n++; d += z.d; if (z.pred != null) pred = (pred || 0) + z.pred; }
  return n ? { pred, d } : null;
}
// Obdobia, ktoré mal bod už uzavreté (úplný týždeň, deň pred jeho „dáta do“) a tento
// report ich má s inými číslami — spätná oprava dát v novom súbore.
function repStatSpatne(Tt, Tp){
  if (!Tt.obdobia.length || !Tp.obdobia.length) return [];
  const hod = T => { const m = {}; T.obdobia.forEach((o, i) => { const r = {}; for (const x of T.rady) { if (!x.h) continue; const k = JSON.stringify([x.p || "", x.m || ""]); r[k] = (r[k] || 0) + (x.h[i] || 0); } m[o] = r; }); return m; };
  const ht = hod(Tt), hp = hod(Tp), out = [];
  for (const o of Tp.obdobia) {
    if (!repStatMa(ht, o) || (repStatJeTyzden(o) ? Tp.neuplne.includes(o) || Tt.neuplne.includes(o) : !(Tp.dataDo && o < Tp.dataDo))) continue;
    if ([...new Set(Object.keys(ht[o]).concat(Object.keys(hp[o])))].some(k => (ht[o][k] || 0) !== (hp[o][k] || 0))) out.push(o);
  }
  return out;
}
function repStatZmeny(M, S, bod){
  const P = bod.model, Z = { pred: { stavKuDnu: bod.stavKuDnu, rez: bod.rez, popis: bod.popis, tenIsty: bod.tenIsty }, neporovna: {}, spatne: {}, dlazdice: {}, vybery: {} };
  for (const k of repStatPouziteTabulky(S)) {
    const Tt = M.tabulky[k];
    if (!Tt) continue;
    const n = repStatNeporovna(Tt, P.tabulky[k]);
    if (n) Z.neporovna[k] = n;
    else if (!bod.tenIsty) { const sp = repStatSpatne(Tt, P.tabulky[k]); if (sp.length) Z.spatne[k] = sp; }
  }
  for (const s of repStatZapnuteSnimky(S)) {
    Z.dlazdice[s.kluc] = (s.dlazdice || []).slice(0, 5).map(d => {
      const def = repStatDlazdicaDef(s, d);
      // „posledný týždeň“ nesie vlastné porovnanie s predošlým týždňom — druhé číslo zmeny
      // (iný týždeň minulého reportu) by na dlaždici miatlo; obe hodnoty ukazuje strana Vývoj
      // „vývoj“ je sám zmena v čase; súčet z viac tabuliek sa porovná, len keď sa dajú porovnať všetky
      return !M.tabulky[def.tabulka] || Z.neporovna[def.tabulka] || def.typ === "posledny" || def.typ === "trend" || repStatAj(def).some(x => !M.tabulky[x.tabulka] || repStatNeporovna(M.tabulky[x.tabulka], P.tabulky[x.tabulka])) ? null : repStatDelta(def.typ || "sucet", repStatUkazovatel(M, def).cislo, repStatUkazovatel(P, def).cislo);
    });
    const v = {};
    if (M.tabulky[s.tabulka]) v.hlavny = repStatZmenyVyberu(M, P, { tabulka: s.tabulka, miery: s.miery });
    if (s.typ === "prehlad" && s.tabulkaVedla && M.tabulky[s.tabulkaVedla]) v.vedla = repStatZmenyVyberu(M, P, { tabulka: s.tabulkaVedla, miery: s.tabulkaVedla === s.tabulka ? s.miery : null });
    Z.vybery[s.kluc] = v;
  }
  return Z;
}
// Vývoj ukazovateľov po reportoch: riadok = dlaždica zapnutej snímky (rovnaká
// definícia len raz), stĺpec = bod; posledný stĺpec je tento report.
function repStatVyvoj(M, S, body, stavKuDnu){
  const riadky = [], videne = new Set(), bunka = u => ({ cislo: u.cislo, text: u.hodnota });
  for (const s of repStatZapnuteSnimky(S)) for (const d of (s.dlazdice || []).slice(0, 5)) {
    const def = repStatDlazdicaDef(s, d), k = repStatDefKluc(def);
    if (videne.has(k)) continue;
    videne.add(k);
    const u = repStatUkazovatel(M, def);
    riadky.push({ snimka: s.kluc, snimkaNazov: s.nazov || "", popis: u.popis, typ: def.typ || "sucet", tabulka: def.tabulka || "", hodnoty: body.map(b => bunka(repStatUkazovatel(b.model, def))).concat([bunka(u)]) });
  }
  return { body: body.map(b => ({ stavKuDnu: b.stavKuDnu, rez: b.rez, popis: b.popis, pred: !!b.pred })).concat([{ stavKuDnu: stavKuDnu || M.rez, rez: M.rez, popis: "tento report", teraz: true }]), riadky };
}
function repStatKontrolyZmien(M, Z){
  const K = [], p = Z.pred, h = k => "„" + M.tabulky[k].harok + "“", kedy = "report k " + repDMR(p.stavKuDnu);
  if (p.tenIsty) K.push({ uroven: "info", kod: "POROVNANIE_TEN_ISTY", text: "Štatistiky čítajú ten istý vstup ako " + kedy + " — nový súbor medzitým neprišiel. Zmeny vznikajú len posunom „Dáta do“; tabuľky bez času sú bez zmeny." });
  for (const [k, n] of Object.entries(Z.neporovna)) {
    if (n.dovod === "nova") K.push({ uroven: "info", kod: "POROVNANIE_NOVA", text: h(k) + ": " + kedy + " túto tabuľku nemal — zmeny sa pri nej neukazujú." });
    else K.push({ uroven: "upozornenie", kod: "POROVNANIE_ROZSAH", text: h(k) + ": " + kedy + " mal dáta od " + repDMR(n.odPred) + ", tento ich má od " + repDMR(n.od) + " — rozdiel súčtov nie je prírastok medzi reportmi, zmeny sa pri nej neukazujú." });
  }
  for (const [k, o] of Object.entries(Z.spatne)) {
    const tyz = repStatJeTyzden(o[0]), co = o.slice(0, 3).map(x => (tyz ? "týždeň " + repStatObdobiePopis(x) : repDM(x))).join(", ") + (o.length > 3 ? ", …" : "");
    K.push({ uroven: "info", kod: "SPATNA_ZMENA", text: h(k) + ": " + o.length + " " + (tyz ? repSk(o.length, "týždeň", "týždne", "týždňov") : repSk(o.length, "deň", "dni", "dní")) + " (" + co + "), " + repSk(o.length, "ktorý", "ktoré", "ktoré") + " mal už " + kedy + ", " + repSk(o.length, "má", "majú", "má") + " v novom súbore iné čísla — zmena súčtu preto nie je len prírastok nových dní." });
  }
  return K;
}

// ── R18.9 Layout: grafy z obdĺžnikov a textu (náhľad = PPTX = PDF) ──
// Farby sérií: odtiene, ktoré sa od seba dajú rozoznať aj vedľa seba (nie dve modré za sebou).
function repStatFarby(T){ const f = []; for (const c of [T.accent, T.green, T.amber, "8E5BD0", T.accent2, "D4537E", T.textSec]) if (!f.includes(c)) f.push(c); return f; }
function repStatStrop(max){
  if (!(max > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  for (const k of [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 5, 6, 8, 10]) if (k * p >= max) return k * p;
  return 10 * p;
}
// Dlaždice štatistík: popis na dva riadky (čo číslo znamená), číslo a pod ním obdobie
// alebo poznámka. Vráti y pod dlaždicami.
const REP_STAT_DL_H = 1.12;
function repStatDlazdice(A, T, kpi, y){
  const n = Math.max(1, kpi.length), med = 0.17, w = (REP_CW - (n - 1) * med) / n, h = REP_STAT_DL_H, ptH = n <= 4 ? 24 : 21, tw = w - 0.25;
  const F = { red: T.red, green: T.green, amber: T.amber, textSec: T.textSec, blue: T.blue, accent: T.accent }, SF = repStatFarby(T);
  SF.forEach((c, i) => { F["f" + i] = c; });                         // „f0“, „f1“ … = farba série grafu (dlaždica časti vo farbe svojho stĺpca)
  kpi.forEach((k, i) => {
    const x = REP_L + i * (w + med);
    A.rect(x, y, w, h, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
    A.rect(x, y, 0.06, h, { fill: k.farba || F[k.akcent] || T.blue });
    A.text(x + 0.17, y + 0.07, tw, 0.32, repZalom(k.popis, tw, 9.5, false, T.font, 2), { pt: 9.5, color: T.textSec, valign: "t", lh: 1.15 });
    // zmena oproti minulému reportu (etapa 2): vpravo v riadku čísla
    const zw = k.zmena ? Math.min(tw * 0.5, repSirkaTextu(k.zmena, 9, true, T.font) + 0.06) : 0;
    A.text(x + 0.17, y + 0.4, tw - zw, 0.36, repSkrat(k.hodnota, tw - zw, ptH, true, T.font), { pt: ptH, bold: true, color: T.text });
    if (k.zmena) A.text(x + w - 0.08 - zw, y + 0.5, zw, 0.2, repSkrat(k.zmena, zw, 9, true, T.font), { pt: 9, bold: true, color: T.textSec, align: "r" });
    if (k.sub) A.text(x + 0.17, y + 0.8, tw, 0.28, repZalom(k.sub, tw, 8, false, T.font, 2), { pt: 8, color: T.textTer, valign: "t", lh: 1.15 });
  });
  return y + h + 0.17;
}
// Legenda v riadkoch zľava; vráti výšku, ktorú zabrala.
function repStatLegenda(A, T, x, y, w, L, F, maxR){
  let lx = x, ly = y, r = 1;
  for (const l of L) {
    const t = repSkrat(l.nazov, 2.6, 8.5, false, T.font), tw = repSirkaTextu(t, 8.5, false, T.font) + 0.1;
    if (lx > x && lx + 0.18 + tw > x + w) { if (r >= (maxR || 2)) break; r++; lx = x; ly += 0.2; }
    A.rect(lx, ly + 0.05, 0.13, 0.1, { fill: l.farba || F[l.f % F.length] });
    A.text(lx + 0.18, ly, tw, 0.2, t, { pt: 8.5, color: T.textSec });
    lx += 0.18 + tw + 0.12;
  }
  return ly - y + 0.24;
}
// Blok „Čo čísla hovoria“ pod grafom: riadok textu = odrážka.
function repStatKresliKomentar(A, T, x, y, w, h, komentar){
  const lh = 9.5 * 1.3 / 72;
  A.rect(x, y, w, h, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
  A.rect(x, y, 0.06, h, { fill: T.accent });
  A.text(x + 0.2, y + 0.08, w * 0.5, 0.24, "Čo čísla hovoria", { pt: 10.5, bold: true });
  if (komentar.zdroj === "auto") A.text(x + w * 0.5, y + 0.1, w * 0.5 - 0.15, 0.18, "Automatický text z dát", { pt: 7.5, italic: true, color: T.textTer, align: "r" });
  let ty = y + 0.38;
  for (const odsek of repStatOdseky(komentar)) {
    const r = repZalom(odsek, w - 0.6, 9.5, false, T.font, 2);
    if (ty + r.length * lh > y + h - 0.04) break;
    A.rect(x + 0.22, ty + lh / 2 - 0.03, 0.06, 0.06, { fill: T.accent });
    A.text(x + 0.38, ty, w - 0.6, r.length * lh, r, { pt: 9.5, valign: "t", lh: 1.3, color: T.text });
    ty += r.length * lh + 0.05;
  }
}
function repStatOdseky(komentar){ return String((komentar && komentar.text) || "").split("\n").map(x => x.trim()).filter(Boolean); }
function repStatKomentarVyska(T, komentar, w, max){
  const lh = 9.5 * 1.3 / 72, o = repStatOdseky(komentar);
  return o.length ? Math.min(max, 0.44 + o.reduce((a, x) => a + repZalom(x, w - 0.6, 9.5, false, T.font, 2).length * lh + 0.05, 0)) : 0;
}
function repStatKresliStlpce(A, T, x, y, w, h, G){
  const F = repStatFarby(T);
  A.text(x, y, w * 0.5, 0.26, repSkrat(G.nazov, w * 0.5, 11, true, T.font), { pt: 11, bold: true });
  let lx = x + w;
  const leg = (t, znacka) => { const tw = repSirkaTextu(t, 8.5, false, T.font) + 0.1; lx -= tw; A.text(lx, y + 0.03, tw, 0.2, t, { pt: 8.5, color: T.textSec }); lx -= 0.18; znacka(lx); lx -= 0.14; };
  if (G.serie.length > 1) for (let i = G.serie.length - 1; i >= 0; i--) leg(repSkrat(G.serie[i], 1.5, 8.5, false, T.font), bx => A.rect(bx, y + 0.08, 0.13, 0.1, { fill: F[i % F.length] }));
  const n = G.body.length;
  if (!n) { A.text(x, y + 0.5, w, 0.3, "Graf nemá úplné obdobie na zobrazenie.", { pt: 10, color: T.textSec }); return; }
  if (G.priemer > 0) leg("priemer " + repSuma(G.priemer) + " za týždeň", bx => A.line(bx - 0.05, y + 0.13, bx + 0.13, y + 0.13, { color: T.amber, lw: 1.5 }));
  const px = x + 0.62, pw = w - 0.67, py = y + 0.55, ph = h - 0.55 - 0.45;
  const max = repStatStrop(Math.max(...G.body.map(b => b.spolu)));
  for (let i = 0; i <= 4; i++) {
    const gy = py + ph - ph * i / 4;
    A.line(px, gy, px + pw, gy, { color: T.border, lw: i ? 0.4 : 0.9 });
    A.text(x, gy - 0.1, 0.55, 0.2, repSuma(max * i / 4), { pt: 8, color: T.textTer, align: "r" });
  }
  const pas = pw / n, bw = Math.min(0.6, pas * 0.68), krok = n > 26 ? 2 : 1, pt = n > 18 ? 7 : 8;
  G.body.forEach((b, i) => {
    const bx = px + i * pas + (pas - bw) / 2;
    let by = py + ph;
    b.v.forEach((v, s) => { const bh = ph * v / max; if (bh >= 0.004) { by -= bh; A.rect(bx, by, bw, bh, { fill: F[s % F.length] }); } });
    if (n <= 26 && b.spolu > 0) A.text(px + i * pas - 0.05, by - 0.17, pas + 0.1, 0.16, repSuma(b.spolu), { pt, color: T.textSec, align: "c" });
    if (i % krok === 0) A.text(px + i * pas - 0.05, py + ph + 0.03, pas + 0.1, 0.18, b.popis, { pt, color: T.textSec, align: "c" });
  });
  if (G.priemer > 0 && G.priemer <= max) { const ay = py + ph - ph * G.priemer / max; A.line(px, ay, px + pw, ay, { color: T.amber, lw: 1.1 }); }
  A.text(px, py + ph + 0.23, pw, 0.18, repSkrat(G.os + (G.poznamka ? " · " + G.poznamka : ""), pw, 7.5, false, T.font), { pt: 7.5, italic: true, color: T.textTer, align: "c" });
}
// Pruhy. Rebríček: dĺžka = hodnota, farba = skupina (legenda) alebo vlastná. Pomer:
// sivý pruh = základ, v ňom farebne časti, za ním „časti z základu · %“.
function repStatKresliPruhy(A, T, x, y, w, h, G){
  const F = repStatFarby(T), vnutri = !!G.pomer && !G.lievik;
  A.text(x, y, w, 0.26, repSkrat(G.nazov, w, 11, true, T.font), { pt: 11, bold: true });
  const n = G.pruhy.length;
  if (!n) { A.text(x, y + 0.45, w, 0.3, "Výber nemá dáta.", { pt: 10, color: T.textSec }); return; }
  const L = vnutri ? [{ nazov: G.zaklad.nazov, farba: T.border }].concat(G.casti.map((c, i) => ({ nazov: c.nazov, f: i }))) : G.legenda;
  const y0 = y + 0.4 + (L && L.length ? repStatLegenda(A, T, x, y + 0.32, w, L, F, 2) : 0);
  const rh = Math.min(0.46, (y + h - y0) / n), lw = Math.min(3.5, w * 0.42), vw = vnutri ? 2.1 : 1.35, bx = x + lw + 0.12, bmax = w - lw - 0.12 - vw;
  const max = Math.max(1, ...G.pruhy.map(p => (vnutri ? Math.max(p.zaklad, p.v) : p.v))), pt = rh < 0.3 ? 8.5 : 9.5;
  G.pruhy.forEach((p, i) => {
    const ry = y0 + i * rh, bh = Math.min(0.26, rh * 0.62), by = ry + (rh - bh) / 2;
    A.text(x, ry, lw, rh, repSkrat(p.nazov, lw, pt, false, T.font), { pt, align: "r" });
    if (vnutri) {
      const tl = Math.max(0.02, bmax * Math.max(p.zaklad, p.v) / max);
      A.rect(bx, by, tl, bh, { fill: T.border });
      let sx = bx;
      p.casti.forEach((c, s) => { const sl = bmax * c / max; if (sl >= 0.004) { A.rect(sx, by, sl, bh, { fill: F[s % F.length] }); sx += sl; } });
      A.text(bx + tl + 0.08, ry, vw - 0.1, rh, repSkrat(repSuma(p.v) + " z " + repSuma(p.zaklad) + (p.pct != null ? " · " + repStatPctText(p.pct) : ""), vw - 0.1, pt, true, T.font), { pt, bold: true });
    } else {
      const bl = Math.max(0.02, bmax * p.v / max);
      A.rect(bx, by, bl, bh, { fill: p.ostatne ? T.textTer : p.jeZaklad ? T.textSec : F[(p.f || 0) % F.length] });
      A.text(bx + bl + 0.08, ry, vw - 0.1, rh, repSuma(p.v) + (p.pct != null ? " · " + repStatPctText(p.pct) : ""), { pt, bold: true });
    }
  });
}
// Tabuľka s číslami vpravo; riadok skupiny a súčtu je zvýraznený. Vráti index
// prvého nenakresleného riadku a y pod tabuľkou.
function repStatKresliTabulku(A, T, x, y, w, tab, od, maxY, pt){
  pt = pt || 9;
  const rh = pt * 1.2 / 72 + 0.1, sir = tab.stlpce.map(s => s.w * w);
  const bunka = (t, cx, cy, i, dx, o) => A.text(cx + 0.06 + dx, cy, sir[i] - 0.12 - dx, rh, repSkrat(t, sir[i] - 0.12 - dx, pt, !!o.bold, T.font), Object.assign({ pt, align: tab.stlpce[i].align || "l" }, o));
  A.rect(x, y, w, rh, { fill: T.tableHead });
  let cx = x;
  tab.stlpce.forEach((s, i) => { if (s.n) bunka(s.n, cx, y, i, 0, { bold: true, color: T.tableHeadText }); cx += sir[i]; });
  y += rh;
  let i = od;
  for (; i < tab.riadky.length; i++) {
    if (y + rh > maxY) break;
    const r = tab.riadky[i], silny = r.typ === "skupina" || r.typ === "spolu";
    if (silny) A.rect(x, y, w, rh, { fill: r.typ === "spolu" ? T.panel : T.rowTint });
    cx = x;
    r.b.forEach((t, j) => { if (t != null && t !== "") bunka(String(t), cx, y, j, j === 0 && tab.odsadit && r.typ === "polozka" ? 0.14 : 0, { bold: silny }); cx += sir[j]; });
    A.line(x, y + rh, x + w, y + rh, { color: T.border, lw: r.typ === "spolu" ? 0.9 : 0.4 });
    y += rh;
  }
  if (!tab.riadky.length) A.text(x, y + 0.05, w, 0.3, "Bez položiek.", { pt: 10, color: T.textSec });
  return { dalsi: i, y };
}
const REP_STAT_DOLE = 6.95;
function repStatHlava(A, T, s, view, strana){
  const y = repHlavicka(A, T, "Štatistiky" + (view.nazov ? " — " + view.nazov : ""), s.nazov + (strana > 1 ? " (" + strana + ")" : ""), s.dataDo ? "Dáta do " + repDMR(s.dataDo) : "");
  if (s.zdroj) A.text(REP_L, 7.08, REP_CW, 0.2, repSkrat(s.zdroj, REP_CW, 7.5, false, T.font), { pt: 7.5, italic: true, color: T.textTer });
  return y;
}
function repStatChyba(A, T, s, y){ A.rect(REP_L, y + 0.1, REP_CW, 0.6, { fill: T.redBg }); A.text(REP_L + 0.15, y + 0.1, REP_CW - 0.3, 0.6, repSkrat(s.chyba, REP_CW - 0.3, 11, false, T.font), { pt: 11, color: T.redDark }); }
REP_LAYOUTY.statPrehlad = function(s, view, T){
  const A = repPrvky(T);
  let y = repStatHlava(A, T, s, view, 1);
  if (s.chyba) { repStatChyba(A, T, s, y); return [{ prvky: A.prvky, nadpis: s.nazov }]; }
  if (s.dlazdice.length) y = repStatDlazdice(A, T, s.dlazdice, y);
  const gw = s.tabulka ? REP_CW * 0.58 : REP_CW, kh = s.graf ? repStatKomentarVyska(T, s.komentar, gw, 1.8) : 0;
  if (s.graf) repStatKresliStlpce(A, T, REP_L, y, gw, REP_STAT_DOLE - y - (kh ? kh + 0.14 : 0), s.graf);
  else A.text(REP_L, y + 0.3, gw, 0.3, "Tabuľka nemá dáta v čase — graf sa nedá nakresliť.", { pt: 10, color: T.textSec });
  if (kh) repStatKresliKomentar(A, T, REP_L, REP_STAT_DOLE - kh, gw, kh, s.komentar);
  if (s.tabulka) {
    const tx = REP_L + gw + 0.3, tw = REP_CW - gw - 0.3;
    A.text(tx, y, tw, 0.26, repSkrat(s.tabulka.nazov + (s.tabulka.zdroj ? " · " + s.tabulka.zdroj : ""), tw, 11, true, T.font), { pt: 11, bold: true });
    const v = repStatKresliTabulku(A, T, tx, y + 0.36, tw, s.tabulka, 0, REP_STAT_DOLE, 9);
    if (v.dalsi < s.tabulka.riadky.length) A.text(tx, v.y + 0.02, tw, 0.18, "+ ďalších " + (s.tabulka.riadky.length - v.dalsi) + " riadkov — celé sú v dátach (XLSX)", { pt: 7.5, italic: true, color: T.textTer });
  }
  return [{ prvky: A.prvky, nadpis: s.nazov }];
};
REP_LAYOUTY.statTabulka = function(s, view, T){
  const strany = [], tab = s.tabulka;
  if (s.chyba || !tab) { const A = repPrvky(T), y = repStatHlava(A, T, s, view, 1); repStatChyba(A, T, Object.assign({ chyba: "Tabuľka nemá dáta." }, s.chyba ? s : {}), y); return [{ prvky: A.prvky, nadpis: s.nazov }]; }
  let od = 0, strana = 0, pred;
  do {
    strana++; pred = od;
    const A = repPrvky(T);
    let y = repStatHlava(A, T, s, view, strana);
    if (strana === 1 && s.dlazdice.length) y = repStatDlazdice(A, T, s.dlazdice, y);
    y += 0.08;
    const zvysok = tab.riadky.length - od, rh10 = 10 * 1.2 / 72 + 0.1, naJeden = Math.floor((REP_STAT_DOLE - y) / rh10) - 1;
    if (zvysok <= naJeden || tab.jedenStlpec) od = repStatKresliTabulku(A, T, REP_L, y, REP_CW, tab, od, REP_STAT_DOLE, 10).dalsi;
    else {
      // dva stĺpce vedľa seba; keď sa zvyšok zmestí na stranu, rozdelí sa na polovice
      const w = (REP_CW - 0.3) / 2, rh9 = 9 * 1.2 / 72 + 0.1, kap = Math.floor((REP_STAT_DOLE - y) / rh9) - 1;
      const vlavo = zvysok <= 2 * kap ? Math.ceil(zvysok / 2) : kap;
      od = repStatKresliTabulku(A, T, REP_L, y, w, tab, od, Math.min(REP_STAT_DOLE, y + (vlavo + 1) * rh9 + 0.001), 9).dalsi;
      if (od < tab.riadky.length) od = repStatKresliTabulku(A, T, REP_L + w + 0.3, y, w, tab, od, REP_STAT_DOLE, 9).dalsi;
    }
    strany.push({ prvky: A.prvky, nadpis: s.nazov + (strana > 1 ? " (" + strana + ")" : "") });
  } while (od < tab.riadky.length && od > pred && strana < 12);
  return strany;
};
REP_LAYOUTY.statRebricek = function(s, view, T){
  const A = repPrvky(T);
  let y = repStatHlava(A, T, s, view, 1);
  if (s.chyba || !s.graf) { repStatChyba(A, T, Object.assign({ chyba: "Rebríček nemá dáta." }, s.chyba ? s : {}), y); return [{ prvky: A.prvky, nadpis: s.nazov }]; }
  if (s.dlazdice.length) y = repStatDlazdice(A, T, s.dlazdice, y);
  const gw = REP_CW * 0.6, tx = REP_L + gw + 0.3, tw = REP_CW - gw - 0.3, h = REP_STAT_DOLE - y;
  repStatKresliPruhy(A, T, REP_L, y, gw, h, s.graf);
  A.rect(tx, y, tw, h, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
  A.rect(tx, y, 0.06, h, { fill: T.accent });
  A.text(tx + 0.22, y + 0.12, tw - 0.4, 0.28, "Čo čísla hovoria", { pt: 12, bold: true });
  const lh = 10.5 * 1.3 / 72;
  let ty = y + 0.52;
  for (const odsek of String((s.komentar && s.komentar.text) || "").split("\n").map(x => x.trim()).filter(Boolean)) {
    const r = repZalom(odsek, tw - 0.62, 10.5, false, T.font, 8);
    if (ty + r.length * lh > y + h - 0.3) break;
    A.rect(tx + 0.24, ty + lh / 2 - 0.03, 0.06, 0.06, { fill: T.accent });
    A.text(tx + 0.4, ty, tw - 0.62, r.length * lh, r, { pt: 10.5, valign: "t", lh: 1.3, color: T.text });
    ty += r.length * lh + 0.12;
  }
  if (s.komentar && s.komentar.zdroj === "auto") A.text(tx + 0.22, y + h - 0.26, tw - 0.4, 0.18, "Automatický text z dát", { pt: 7.5, italic: true, color: T.textTer });
  return [{ prvky: A.prvky, nadpis: s.nazov }];
};

// ── R18.10 XLSX: ukazovatele snímok a dáta, z ktorých sa počítali ─
function repStatXlsxHarky(X, stat, view){
  const M = stat.model, u = [], d = [], c = [];
  for (const s of view.snimky.filter(x => x.balik === "statistiky")) {
    if (s.typ === "statSuhrn") { u.push([s.nazov, s.naratiVZdroj === "auto" ? "súhrn (automatický)" : "súhrn", s.naratiV, "", "", "", ""]); continue; }   // dlaždice súhrnu sú ukazovatele snímok nižšie
    for (const k of s.dlazdice || []) u.push([s.nazov, "ukazovateľ", k.popis, k.cislo == null ? k.hodnota : k.cislo, k.sub || "", k.pred == null ? "" : k.pred, k.delta == null ? "" : k.delta]);
    for (const p of (s.graf && s.graf.pruhy) || []) u.push([s.nazov, s.graf.pomer ? "pomer" : "rebríček", p.nazov, p.v, s.graf.pomer && !s.graf.lievik ? "z " + repSuma(p.zaklad) + (p.pct == null ? "" : " · " + repStatPctText(p.pct)) : p.pct == null ? "" : repXlsxPct(p.pct), p.d == null || p.nove ? "" : p.v - p.d, p.d == null ? "" : p.d]);
    if (s.komentar && s.komentar.text) u.push([s.nazov, s.komentar.zdroj === "auto" ? "komentár (automatický)" : "komentár", s.komentar.text, "", "", "", ""]);
  }
  const maZmeny = !!stat.zmeny, vyvoj = [];
  if (stat.trend) for (const r of stat.trend.riadky) vyvoj.push([r.snimkaNazov, r.popis].concat(r.hodnoty.map(h => (h.cislo == null ? h.text : h.cislo))));
  const pouzite = repStatPouziteTabulky(stat.nastavenie);
  for (const T of Object.values(M.tabulky)) {
    if (!pouzite.has(T.kluc)) continue;
    const suc = {};
    for (const r of T.rady) { const k = JSON.stringify([r.sk, r.pn, r.mn]); suc[k] = (suc[k] || 0) + r.spolu; }
    for (const [k, v] of Object.entries(suc)) { const a = JSON.parse(k); d.push([T.harok, a[0], a[1], a[2], v, repXlsxDatum(T.od), repXlsxDatum(T.dataDo)]); }
    if (T.obdobia.length) {
      const mena = T.miery.length ? T.miery.map(m => m.nazov) : [""];
      for (const m of mena) {
        const h = repStatRadCasu(T, T.rady.filter(r => r.mn === m));
        T.obdobia.forEach((o, i) => c.push([T.harok, m, repStatJeTyzden(o) ? "týždeň " + repStatObdobiePopis(o) : "deň", repXlsxDatum(repStatObdobieOd(o)), repXlsxDatum(repStatObdobieDo(o)), T.neuplne.includes(o) ? "neúplný" : "", h[i]]));
      }
    }
  }
  const harky = stat.trend ? [["Štat. vývoj", repXlsxHarok(X, ["Snímka", "Ukazovateľ"].concat(stat.trend.body.map(b => (b.teraz ? "Tento report (" + repDMR(b.stavKuDnu) + ")" : "Report k " + repDMR(b.stavKuDnu)))), vyvoj, [34, 40].concat(stat.trend.body.map(() => 20)))]] : [];
  return [["Štatistiky", repXlsxHarok(X, ["Snímka", "Druh", "Ukazovateľ", "Hodnota", "Poznámka"].concat(maZmeny ? ["Minule (" + repDMR(stat.zmeny.pred.stavKuDnu) + ")", "Zmena"] : []), maZmeny ? u : u.map(r => r.slice(0, 5)), [34, 16, 46, 16, 44].concat(maZmeny ? [18, 12] : []))],
    ["Štat. položky", repXlsxHarok(X, ["Tabuľka", "Skupina", "Položka", "Miera", "Hodnota", "Dáta od", "Dáta do"], d, [22, 26, 46, 26, 12, 12, 12])],
    ["Štat. v čase", repXlsxHarok(X, ["Tabuľka", "Miera", "Obdobie", "Od", "Do", "Úplnosť", "Hodnota"], c.slice(0, 30000), [22, 30, 14, 12, 12, 10, 12])]].concat(harky);
}

// ── R18.11 Obrazovky: import, nastavenie v profile, kontrola, úsudok ──
// Posledný vstup štatistík programu. Počas dávky (viac súborov naraz) sa zoznam
// vstupov neobnovuje — pamätá sa id z tejto relácie, inak by druhý súbor
// zlučoval so stavom pred prvým.
async function repStatPredosly(){
  const s = REP.statPosl && REP.program && REP.statPosl.program === REP.program.id ? REP.statPosl.id : null, v = repPosledny("stat");
  const id = s && !REP.vstupy.some(x => x.id === s) ? s : v ? v.id : s;
  return id ? await repNacitajVstup(id) : null;
}
// Výťah vstupu na zobrazenie: tabuľka = hárok, riadok = obdobie alebo položka.
function repStatVstupHarky(obsah){
  const c = v => (v == null ? "" : String(v));
  return ((obsah && obsah.tabulky) || []).map(t => {
    if (t.obdobia.length) return { nazov: t.harok + " (" + t.obdobia.length + ")", stlpce: [t.zrno === "tyzden" ? "Rok / týždeň" : "Deň"].concat(t.rady.map(r => (r.p ? r.p + (r.m ? " · " + r.m : "") : r.m))),
      riadky: t.obdobia.map((o, i) => [repStatJeTyzden(o) ? o.slice(0, 4) + " / " + repStatObdobiePopis(o) : repDMR(o)].concat(t.rady.map(r => c(r.h[i])))) };
    const mie = [...new Set(t.rady.map(r => r.m))], pol = [...new Set(t.rady.map(r => r.p))];
    return { nazov: t.harok + " (" + pol.length + ")", stlpce: ["Položka"].concat(mie), riadky: pol.map(p => [p].concat(mie.map(m => { const r = t.rady.find(x => x.p === p && x.m === m); return r ? c(r.h) : ""; }))) };
  });
}
function repStatS(){ const P = REP.profilNavrh; return P.statistiky && Array.isArray(P.statistiky.snimky) ? P.statistiky : (P.statistiky = { vHlavnom: true, ciselnik: [], miery: [], snimky: [] }); }
function repStatMieryTabulky(kluc){ const t = ((REP.profilStat && REP.profilStat.tabulky) || []).find(x => x.kluc === kluc); return t ? [...new Set(t.rady.map(r => r.m).filter(Boolean))] : []; }
function repStatObjekt(cesta){ let o = repStatS(); for (const k of String(cesta).split(".").filter(Boolean)) { if (o[k] == null) o[k] = {}; o = o[k]; } return o; }
function repStatNastav(cesta, kluc, hodnota, prekresli){ repStatObjekt(cesta)[kluc] = hodnota; if (prekresli) repPrekresli(); }
function repStatMiera(cesta, i, zap){
  const o = repStatObjekt(cesta), m = repStatMieryTabulky(o.tabulka || repStatObjekt(cesta.split(".").slice(0, 2).join(".")).tabulka)[i];
  if (m == null) return;
  const s = new Set(o.miery || []); if (zap) s.add(m); else s.delete(m);
  o.miery = [...s]; if (!o.miery.length) delete o.miery;
  repPrekresli();
}
function repStatMenovatel(cesta, i){
  const o = repStatObjekt(cesta), m = repStatMieryTabulky(o.tabulka || repStatObjekt(cesta.split(".").slice(0, 2).join(".")).tabulka)[i - 1];
  if (m == null) delete o.z; else o.z = { miery: [m] };
  repPrekresli();
}
function repStatZaklad(cesta, i){
  const s = repStatObjekt(cesta), m = repStatMieryTabulky(s.tabulka)[i - 1];
  if (m == null) delete s.zaklad; else s.zaklad = [m];
  repPrekresli();
}
// nanovo = snímky zloží návrh znova z tvaru tabuliek; číselník a názvy mier ostanú.
function repStatNavrhni(nanovo){
  if (!REP.profilStat) return alert("Program zatiaľ nemá štatistické dáta — nahrajte súbor XLSX v časti Vstupy.");
  const pred = repStatNastavenie(REP.profilNavrh);
  if (nanovo && pred && pred.snimky.length && !confirm("Zložiť snímky štatistík nanovo podľa súborov? Doterajšie zloženie snímok a dlaždíc sa nahradí (číselník a názvy mier ostanú). Platí po uložení profilu.")) return;
  REP.profilNavrh.statistiky = repStatNavrh(REP.profilStat, nanovo && pred ? { vHlavnom: pred.vHlavnom, ciselnik: pred.ciselnik, miery: pred.miery } : pred);
  repPrekresli();
}
// Nastavenie štatistík ako súbor JSON: prenos medzi programami a príprava mimo appky.
// Pri načítaní sa berie len to, čo nastavenie pozná — nič iné sa do profilu nedostane.
function repStatNastavenieZJson(o){
  const S0 = o && typeof o === "object" && o.statistiky && typeof o.statistiky === "object" ? o.statistiky : o;
  if (!S0 || typeof S0 !== "object" || !Array.isArray(S0.snimky)) return null;
  const t = (x, n) => String(x == null ? "" : x).trim().slice(0, n), pole = (a, n) => (Array.isArray(a) ? a.map(x => t(x, 200)).filter(Boolean).slice(0, n) : []);
  const vyber = (x, z) => { for (const k of ["miery", "polozky"]) { const p = pole(x[k], 60); if (p.length) z[k] = p; } if (t(x.skupina, 60)) z.skupina = t(x.skupina, 60); return z; };
  const dlazdica = x => {
    if (!x || typeof x !== "object") return null;
    const z = vyber(x, { popis: t(x.popis, 60), typ: REP_STAT_UKAZ[x.typ] ? x.typ : "sucet" });
    if (t(x.tabulka, 200)) z.tabulka = t(x.tabulka, 200);
    if (x.z && typeof x.z === "object") { const m = vyber(x.z, {}); if (Object.keys(m).length) z.z = m; }
    const aj = (Array.isArray(x.aj) ? x.aj : []).filter(a => a && typeof a === "object" && t(a.tabulka, 200)).slice(0, 4).map(a => vyber(a, { tabulka: t(a.tabulka, 200) }));
    if (aj.length) z.aj = aj;
    if (t(x.pozn, 90)) z.pozn = t(x.pozn, 90);
    if (x.suhrn === true) z.suhrn = true;
    if (["red", "green", "amber", "blue", "accent", "textSec", "f0", "f1", "f2", "f3", "f4", "f5", "f6"].includes(x.akcent)) z.akcent = x.akcent;
    return z;
  };
  const kluce = new Set();
  const snimky = S0.snimky.filter(x => x && typeof x === "object" && REP_STAT_TYPY[x.typ]).slice(0, 30).map(x => {
    const z = { kluc: t(x.kluc, 20), typ: x.typ, nazov: t(x.nazov, 90) || "Snímka", zap: x.zap !== false, tabulka: t(x.tabulka, 200), dlazdice: (Array.isArray(x.dlazdice) ? x.dlazdice : []).map(dlazdica).filter(Boolean).slice(0, 5) };
    for (let n = 1; !z.kluc || kluce.has(z.kluc); n++) z.kluc = "s" + n;
    kluce.add(z.kluc);
    if (pole(x.miery, 60).length) z.miery = pole(x.miery, 60);
    if (x.typ === "prehlad") {
      const g = x.graf && typeof x.graf === "object" ? x.graf : {};
      z.graf = Object.assign({}, g.poMierach ? { poMierach: true } : {}, t(g.rozdel, 200) ? { rozdel: t(g.rozdel, 200) } : {}, t(g.nazov, 60) ? { nazov: t(g.nazov, 60) } : {});
      z.tabulkaVedla = t(x.tabulkaVedla, 200);
    }
    if (x.typ === "rebricek") {
      z.podla = ["polozky", "skupiny", "miery"].includes(x.podla) ? x.podla : "polozky"; z.max = Math.max(3, Math.min(14, +x.max || 12));
      if (pole(x.zaklad, 4).length) z.zaklad = pole(x.zaklad, 4);
      if (t(x.castiNazov, 40)) z.castiNazov = t(x.castiNazov, 40);
      const aj = (Array.isArray(x.aj) ? x.aj : []).filter(a => a && typeof a === "object" && t(a.tabulka, 200) && t(a.nazov, 80)).slice(0, 6).map(a => vyber(a, { nazov: t(a.nazov, 80), tabulka: t(a.tabulka, 200) }));
      if (aj.length) z.aj = aj;
    }
    return z;
  });
  if (!snimky.length) return null;                                   // súbor bez jedinej platnej snímky nastavenie nenahradí
  const por = (x, i) => (Number.isFinite(+x.poradie) && x.poradie !== "" && x.poradie != null ? +x.poradie : i + 1);
  return { vHlavnom: S0.vHlavnom !== false,
    ciselnik: (Array.isArray(S0.ciselnik) ? S0.ciselnik : []).filter(x => x && typeof x === "object" && t(x.zdroj, 300)).slice(0, 3000).map((x, i) => ({ zdroj: t(x.zdroj, 300), nazov: t(x.nazov, 80) || t(x.zdroj, 80), skupina: t(x.skupina, 60), poradie: por(x, i) })),
    miery: (Array.isArray(S0.miery) ? S0.miery : []).filter(x => x && typeof x === "object" && t(x.zdroj, 300)).slice(0, 300).map(x => ({ zdroj: t(x.zdroj, 300), nazov: t(x.nazov, 60) || t(x.zdroj, 60) })), snimky };
}
function repStatExport(){
  const S = repStatNastavenie(REP.profilNavrh);
  if (!S) return alert("Program nemá vlastné nastavenie štatistík.");
  downloadBlob(new Blob([JSON.stringify({ co: "nastavenie-statistik", schema: 1, statistiky: S }, null, 2)], { type: "application/json" }), ((REP.program && REP.program.kod) || "program") + "_Statistiky_nastavenie.json");
}
async function repStatImportNastavenia(input){
  const f = input && input.files && input.files[0];
  if (input) input.value = "";
  if (!f) return;
  let S = null;
  try { const txt = await f.text(); S = repStatNastavenieZJson(JSON.parse(txt.charCodeAt(0) === 65279 ? txt.slice(1) : txt)); } catch (e) { console.error("Reporting: nastavenie štatistík zo súboru", e); }
  if (!S) return alert("Súbor „" + f.name + "“ nie je nastavenie štatistík (čaká sa JSON so zoznamom snímok).");
  const pred = repStatNastavenie(REP.profilNavrh);
  if (pred && (pred.snimky.length || (pred.ciselnik || []).length) && !confirm("Nahradiť doterajšie nastavenie štatistík nastavením zo súboru „" + f.name + "“? Platí po uložení profilu.")) return;
  // položky a miery, ktoré súbory programu majú a nastavenie nie, sa doplnia na koniec číselníka
  REP.profilNavrh.statistiky = REP.profilStat ? repStatNavrh(REP.profilStat, S) : S;
  const mam = new Set(((REP.profilStat && REP.profilStat.tabulky) || []).map(x => x.kluc)), chyba = REP.profilStat ? [...repStatPouziteTabulky(S)].filter(k => !mam.has(k)) : [];
  repPrekresli();
  alert("Načítané: " + S.snimky.length + " " + repSk(S.snimky.length, "snímka", "snímky", "snímok") + ", " + S.ciselnik.length + " položiek číselníka." + (chyba.length ? " Tabuľky, ktoré súbory programu nemajú: " + chyba.join(", ") + " — snímky nad nimi budú prázdne." : "") + " Nastavenie platí po uložení profilu.");
}
function repStatZrus(){ if (confirm("Zrušiť vlastné nastavenie štatistík? Report potom pôjde podľa automatického návrhu zo súborov; číselník a zloženie snímok sa stratia po uložení profilu.")) { delete REP.profilNavrh.statistiky; repPrekresli(); } }
function repStatSnimkaPridaj(){ const S = repStatS(), t = ((REP.profilStat && REP.profilStat.tabulky) || [])[0]; S.snimky.push({ kluc: repStatNovyKluc(S), typ: "rebricek", nazov: "Nová snímka", zap: true, tabulka: t ? t.kluc : "", dlazdice: [], podla: "polozky", max: 12 }); repPrekresli(); }
function repStatSnimkaOdober(i){ repStatS().snimky.splice(i, 1); repPrekresli(); }
function repStatSnimkaPosun(i, smer){ const z = repStatS().snimky, j = i + smer; if (j < 0 || j >= z.length) return; [z[i], z[j]] = [z[j], z[i]]; repPrekresli(); }
function repStatDlazdicaPridaj(i){ const s = repStatS().snimky[i]; s.dlazdice = s.dlazdice || []; if (s.dlazdice.length >= 5) return alert("Snímka má najviac 5 dlaždíc."); s.dlazdice.push({ popis: "Spolu", typ: "sucet", tabulka: s.tabulka }); repPrekresli(); }
function repStatDlazdicaOdober(i, j){ repStatS().snimky[i].dlazdice.splice(j, 1); repPrekresli(); }
function repStatProfilHtml(P, pis){
  const O = REP.profilStat, T = (O && O.tabulky) || [], S = repStatNastavenie(P), zam = pis ? "" : " disabled";
  const hlava = '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Štatistiky</b><div class="csub" style="margin:2px 0 6px">Snímky z nahratých štatistických dát (počty po dňoch, týždňoch alebo položkách). Čo čísla znamenajú, hovorí toto nastavenie: krátke názvy položiek, skupiny a zloženie snímok. ' +
    (T.length ? "Program má " + T.length + " " + repSk(T.length, "tabuľku", "tabuľky", "tabuliek") + ": " + esc(T.map(t => t.harok + " (" + (REP_STAT_TVAR[t.tvar] || t.tvar) + ")").join(", ")) + "." : "Program zatiaľ štatistické dáta nemá — nahrajte súbor XLSX v časti Vstupy.") + "</div>";
  const tabOpt = (k, prazdna) => (prazdna ? '<option value="">' + prazdna + "</option>" : "") + T.map(t => '<option value="' + esc(t.kluc) + '"' + (t.kluc === k ? " selected" : "") + ">" + esc(t.harok) + "</option>").join("") + (k && !T.some(t => t.kluc === k) ? '<option value="' + esc(k) + '" selected>' + esc(k) + " — v súboroch nie je</option>" : "");
  const sel = (moz, v) => Object.entries(moz).map(([k, t]) => '<option value="' + k + '"' + (k === v ? " selected" : "") + ">" + esc(t) + "</option>").join("");
  const miery = (cesta, tab, vybrane) => { const M = repStatMieryTabulky(tab); return M.length < 2 ? "" : '<span class="csub" style="margin:0">miery:</span> ' + M.map((m, k) => '<label style="display:inline-flex;gap:3px;align-items:center;margin:0 8px 0 0"><input type="checkbox"' + ((vybrane || []).includes(m) ? " checked" : "") + zam + ' onchange="repStatMiera(\'' + cesta + "'," + k + ',this.checked)">' + esc(m) + "</label>").join("") + '<span class="csub" style="margin:0">(nič = všetky)</span>'; };
  // Podiel: z čoho sa ráta — z celku tabuľky, alebo z inej miery (úspešnosť: odoslané z prijatých).
  const menovatel = (cesta, tab, z) => { const M = repStatMieryTabulky(tab), v = repNorm((z && (z.miery || [])[0]) || ""); return M.length < 2 ? "" : '<label style="display:inline-flex;gap:4px;align-items:center;margin:0">z <select aria-label="Podiel z čoho"' + zam + ' onchange="repStatMenovatel(\'' + cesta + '\', this.selectedIndex)"><option>celku tabuľky</option>' + M.map(m => "<option" + (v && repNorm(m) === v ? " selected" : "") + ">" + esc("miery " + m) + "</option>").join("") + "</select></label>"; };
  // Pomer: miera, ku ktorej sa ostatné pomeriavajú (prijaté → z toho odoslané). Vybrané miery snímky sú potom časti.
  const zaklad = (cesta, s) => { const M = repStatMieryTabulky(s.tabulka), v = repNorm((s.zaklad || [])[0] || ""); return M.length < 2 ? "" : '<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 0 0" title="Pruh ukáže, koľko z tejto miery tvoria vybrané miery snímky (napr. z prijatých odoslané)">v pomere k <select aria-label="Pomer k miere"' + zam + ' onchange="repStatZaklad(\'' + cesta + '\', this.selectedIndex)"><option>— bez pomeru —</option>' + M.map(m => "<option" + (v && repNorm(m) === v ? " selected" : "") + ">" + esc(m) + "</option>").join("") + "</select></label>"; };
  const rozmery = T.filter(t => t.tvar === "rozmery");
  const subor = pis ? '<button class="aabtn" title="Stiahne nastavenie štatistík ako súbor JSON" onclick="repStatExport()">⬇ Nastavenie do súboru</button>' : "";
  const zoSuboru = pis ? '<label class="aabtn" style="cursor:pointer" title="Načíta nastavenie štatistík zo súboru JSON (názvy, skupiny, snímky)">⬆ Nastavenie zo súboru<input type="file" accept=".json,application/json" style="display:none" onchange="repStatImportNastavenia(this)"></label>' : "";
  if (!S) return hlava + (T.length ? '<div class="csub" style="margin:0 0 6px">Bez vlastného nastavenia ide report podľa automatického návrhu zo súborov.</div>' + (pis ? '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="aabtn" onclick="repStatNavrhni()">Navrhnúť zo súborov a upraviť</button>' + zoSuboru + "</div>" : "") : "") + "</div>";
  const skupiny = [...new Set((S.ciselnik || []).map(x => String(x.skupina || "").trim()).filter(Boolean))];
  const cis =(S.ciselnik || []).map((x, i) => '<tr><td class="csub" style="margin:0">' + esc(x.zdroj) + '</td><td><input value="' + esc(x.nazov || "") + '" maxlength="80" style="width:100%"' + zam + ' onchange="repStatNastav(\'ciselnik.' + i + "','nazov',this.value.trim())\"></td>" +
    '<td><input value="' + esc(x.skupina || "") + '" maxlength="60" list="repStatSkupiny" style="width:100%"' + zam + ' onchange="repStatNastav(\'ciselnik.' + i + "','skupina',this.value.trim(),true)\"></td>" +
    '<td><input type="number" value="' + esc(x.poradie == null ? "" : x.poradie) + '" style="width:70px"' + zam + ' onchange="repStatNastav(\'ciselnik.' + i + "','poradie',this.value===''?null:+this.value)\"></td></tr>").join("");
  const mie = (S.miery || []).map((x, i) => '<tr><td class="csub" style="margin:0">' + esc(x.zdroj) + '</td><td><input value="' + esc(x.nazov || "") + '" maxlength="60" style="width:100%"' + zam + ' onchange="repStatNastav(\'miery.' + i + "','nazov',this.value.trim())\"></td></tr>").join("");
  const snimky = S.snimky.map((s, i) => {
    const c = "snimky." + i;
    const dl = (s.dlazdice || []).map((d, j) => '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:3px 0"><input value="' + esc(d.popis || "") + '" maxlength="60" style="width:200px" aria-label="Popis dlaždice"' + zam + ' onchange="repStatNastav(\'' + c + ".dlazdice." + j + "','popis',this.value.trim())\">" +
      '<select aria-label="Ukazovateľ"' + zam + ' onchange="repStatNastav(\'' + c + ".dlazdice." + j + "','typ',this.value,true)\">" + sel(REP_STAT_UKAZ, d.typ || "sucet") + "</select>" +
      '<select aria-label="Tabuľka dlaždice"' + zam + ' onchange="repStatNastav(\'' + c + ".dlazdice." + j + "','tabulka',this.value,true)\">" + tabOpt(d.tabulka || s.tabulka) + "</select>" + miery(c + ".dlazdice." + j, d.tabulka || s.tabulka, d.miery) + (d.typ === "podiel" ? menovatel(c + ".dlazdice." + j, d.tabulka || s.tabulka, d.z) : "") +
      '<input value="' + esc(d.pozn || "") + '" maxlength="90" style="width:230px" placeholder="text pod číslom (prázdne = obdobie)" aria-label="Text pod číslom"' + zam + ' onchange="repStatNastav(\'' + c + ".dlazdice." + j + "','pozn',this.value.trim())\">" +
      '<label style="display:inline-flex;gap:3px;align-items:center;margin:0" title="Dlaždica ide aj na stranu Súhrn (report len zo štatistík). Keď nie je označená žiadna, ide prvá dlaždica každej snímky."><input type="checkbox"' + (d.suhrn ? " checked" : "") + zam + ' onchange="repStatNastav(\'' + c + ".dlazdice." + j + "','suhrn',this.checked)\">do súhrnu</label>" +
      (repStatAj(d).length ? '<span class="csub" style="margin:0" title="Súčet aj z ďalších tabuliek — upravuje sa v súbore nastavenia">+ ' + repStatAj(d).length + " " + repSk(repStatAj(d).length, "tabuľka", "tabuľky", "tabuliek") + "</span>" : "") +
      (pis ? '<button class="aabtn" title="Odobrať dlaždicu" onclick="repStatDlazdicaOdober(' + i + "," + j + ')">✕</button>' : "") + "</div>").join("");
    return '<div style="border-top:1px solid var(--line);padding:8px 0"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
      '<input type="checkbox" title="Snímka je v reporte"' + (s.zap !== false ? " checked" : "") + zam + ' onchange="repStatNastav(\'' + c + "','zap',this.checked)\">" +
      '<input value="' + esc(s.nazov || "") + '" maxlength="90" style="flex:1;min-width:220px" aria-label="Názov snímky"' + zam + ' onchange="repStatNastav(\'' + c + "','nazov',this.value.trim())\">" +
      '<select aria-label="Typ snímky"' + zam + ' onchange="repStatNastav(\'' + c + "','typ',this.value,true)\">" + sel({ prehlad: "Prehľad", tabulka: "Tabuľka položiek", rebricek: "Rebríček" }, s.typ) + "</select>" +
      '<select aria-label="Tabuľka snímky"' + zam + ' onchange="repStatNastav(\'' + c + "','tabulka',this.value,true)\">" + tabOpt(s.tabulka) + "</select>" +
      (pis ? '<button class="aabtn" title="Vyššie"' + (i ? "" : " disabled") + ' onclick="repStatSnimkaPosun(' + i + ',-1)">▲</button><button class="aabtn" title="Nižšie"' + (i < S.snimky.length - 1 ? "" : " disabled") + ' onclick="repStatSnimkaPosun(' + i + ',1)">▼</button><button class="aabtn" title="Odobrať snímku" onclick="repStatSnimkaOdober(' + i + ')">✕</button>' : "") + "</div>" +
      '<div style="margin:4px 0 0 24px">' + miery(c, s.tabulka, s.miery) +
      (s.typ === "prehlad" ? ' <label style="display:inline-flex;gap:3px;align-items:center;margin:0 10px 0 0"><input type="checkbox"' + ((s.graf || {}).poMierach ? " checked" : "") + zam + ' onchange="repStatNastav(\'' + c + ".graf','poMierach',this.checked)\">graf delený po mierach</label>" +
        '<label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 0 0">tabuľka vedľa grafu <select' + zam + ' onchange="repStatNastav(\'' + c + "','tabulkaVedla',this.value)\">" + tabOpt(s.tabulkaVedla || "", "— žiadna —") + "</select></label>" +
        (rozmery.length ? '<label style="display:inline-flex;gap:4px;align-items:center;margin:0" title="Stĺpec týždňa sa rozdelí podielmi z tabuľky tých istých položiek podľa rozmerov — prepočet, graf to pod sebou povie">stĺpce rozdeliť podľa <select' + zam + ' onchange="repStatNastav(\'' + c + ".graf','rozdel',this.value)\">" + '<option value="">— nedeliť —</option>' + rozmery.map(t => '<option value="' + esc(t.kluc) + '"' + ((s.graf || {}).rozdel === t.kluc ? " selected" : "") + ">" + esc(t.harok) + "</option>").join("") + "</select></label>" : "") : "") +
      (s.typ === "rebricek" ? ' <label style="display:inline-flex;gap:4px;align-items:center;margin:0 10px 0 0">pruhy podľa <select' + zam + ' onchange="repStatNastav(\'' + c + "','podla',this.value)\">" + sel({ polozky: "položiek", skupiny: "skupín", miery: "mier" }, s.podla || "polozky") + "</select></label>" +
        zaklad(c, s) +
        '<label style="display:inline-flex;gap:4px;align-items:center;margin:0">najviac pruhov <input type="number" min="3" max="14" value="' + esc(s.max || 12) + '" style="width:60px"' + zam + ' onchange="repStatNastav(\'' + c + "','max',+this.value||12)\"></label>" : "") +
      '<div style="margin-top:4px"><span class="csub" style="margin:0">Dlaždice (najviac 5):</span>' + dl + (pis ? '<button class="aabtn" style="margin-top:2px" onclick="repStatDlazdicaPridaj(' + i + ')">+ dlaždica</button>' : "") + "</div></div></div>";
  }).join("");
  return hlava + (P.bezPlanu ? "" : '<label style="display:flex;gap:6px;align-items:center;margin:0 0 6px"><input type="checkbox"' + (S.vHlavnom !== false ? " checked" : "") + zam + ' onchange="repStatNastav(\'\',\'vHlavnom\',this.checked)"> Štatistiky sú aj v hlavnom reporte <span class="csub" style="margin:0">(vlastný súbor Štatistiky sa dá stiahnuť vždy; v reporte sa to dá zmeniť pre jedno obdobie)</span></label>') +
    '<datalist id="repStatSkupiny">' + skupiny.map(g => '<option value="' + esc(g) + '">').join("") + "</datalist>" +
    '<details style="margin:4px 0"><summary><b>Číselník položiek</b> <span class="csub" style="margin:0">' + (S.ciselnik || []).length + " položiek · " + skupiny.length + " skupín — krátky názov ide do snímok, rovnaký krátky názov zlúči viac položiek do jednej</span></summary>" +
    (cis ? '<div style="overflow-x:auto"><table style="width:100%"><tr class="csub"><th>Názov v súbore</th><th>Krátky názov</th><th>Skupina</th><th>Poradie</th></tr>' + cis + "</table></div>" : '<div class="csub">Súbory nemajú položky.</div>') + "</details>" +
    (mie ? '<details style="margin:4px 0"><summary><b>Názvy mier</b> <span class="csub" style="margin:0">' + S.miery.length + " — stĺpce súboru pod vlastným názvom</span></summary>" + '<table style="width:100%"><tr class="csub"><th>Názov v súbore</th><th>Názov v reporte</th></tr>' + mie + "</table></details>" : "") +
    '<div style="margin-top:6px"><b>Snímky</b>' + (snimky || '<div class="csub">Zatiaľ žiadna snímka.</div>') + "</div>" +
    (pis ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="aabtn" onclick="repStatSnimkaPridaj()">+ Pridať snímku</button>' + (T.length ? '<button class="aabtn" title="Doplní do číselníka položky a miery, ktoré v ňom ešte nie sú; snímky nemení" onclick="repStatNavrhni()">Doplniť číselník zo súborov</button>' : "") +
      (T.length ? '<button class="aabtn" title="Zloží snímky nanovo z tvaru tabuliek v súboroch; číselník a názvy mier ostanú" onclick="repStatNavrhni(true)">Navrhnúť snímky nanovo</button>' : "") + subor + zoSuboru +
      '<button class="aabtn" onclick="repStatZrus()">Zrušiť vlastné nastavenie</button></div>' : "") + "</div>";
}
// Kontrola dát: tabuľky, z ktorých štatistiky počítajú, a nálezy nad nimi.
function repStatKontrolaHtml(K){
  const S = K.stat;
  if (!S) return "";
  const pouzite = repStatPouziteTabulky(S.nastavenie), T = Object.values(S.model.tabulky).filter(t => pouzite.has(t.kluc));
  const nalezy = S.kontroly.filter(k => k.uroven !== "info").length;
  const riadok = k => '<div style="padding:4px 0;border-top:1px solid var(--line)"><span style="color:' + (k.uroven === "chyba" ? "var(--neg)" : k.uroven === "upozornenie" ? "var(--warn,#b7791f)" : "var(--muted)") + '">' + (k.uroven === "chyba" ? "✗" : k.uroven === "upozornenie" ? "!" : "i") + "</span> " + esc(k.text) + "</div>";
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Štatistiky — ' + nalezy + " " + repSk(nalezy, "upozornenie", "upozornenia", "upozornení") + '</b><div class="csub" style="margin:2px 0 4px">Súčty report ráta z riadkov, súčtové riadky súboru s nimi len porovná. Dáta do ' + esc(repDMR(S.rez)) + " — " +
    (T.length ? esc(T.map(t => t.harok + ": " + (t.tvar === "dni" && t.miery.length >= 2 ? t.miery.length + " " + repSk(t.miery.length, "miera", "miery", "mier") : repSuma(t.spolu)) + (t.dataDo && t.dataDo !== S.rez ? " (do " + repDMR(t.dataDo) + ")" : "")).join(" · ")) : "žiadna snímka nepoužíva tabuľku zo súborov") + "</div>" +
    (S.kontroly.map(riadok).join("") || '<div class="csub">Bez nálezov.</div>') + "</div>";
}
function repStatUsudok(){ const u = REP.cyklusObsah.usudok = REP.cyklusObsah.usudok || {}; return u.stat = u.stat || {}; }
function repStatRez(v){ const s = repStatUsudok(), d = repDatum(v); if (d) s.do = d; else delete s.do; repPrekresli(); }
// zdroj = "ai" pri prevzatí návrhu modelu; ručná úprava prevzatého textu ho zmení na „AI návrh, upravený“.
function repStatKomentarNastav(kluc, text, zdroj){
  const s = repStatUsudok(), t = String(text).trim(), Zd = s.komentareZdroj || {};
  s.komentare = s.komentare || {};
  const z = !t ? null : zdroj || (s.komentare[kluc] !== t ? repZdrojPoUprave(Zd[kluc]) : Zd[kluc]);
  if (t) s.komentare[kluc] = t; else delete s.komentare[kluc];
  if (z && z !== "rucne") { s.komentareZdroj = Zd; Zd[kluc] = z; } else if (s.komentareZdroj) delete s.komentareZdroj[kluc];
}
function repStatUsudokHtml(K){
  if (!K.stat) return "";
  const us = ((REP.cyklusObsah.usudok || {}).stat) || {}, kom = us.komentare || {};
  const reb = K.view.snimky.filter(s => s.balik === "statistiky" && !s.chyba && s.graf && s.komentarAuto != null);   // rebríček aj prehľad s grafom
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Štatistiky</b><div class="csub" style="margin:2px 0 6px">Dáta do = deň, ku ktorému sa štatistiky rátajú. Prázdne = stav ku dňu reportu (' + esc(repDMR(REP.cyklus.stav_ku_dnu)) + "). Denné dáta sa orežú, neúplný posledný týždeň sa v grafe nekreslí.</div>" +
    '<div class="mfield" style="max-width:220px"><label>Dáta do</label><input type="date" value="' + esc(us.do || "") + '" onchange="repStatRez(this.value)"></div>' +
    reb.map(s => '<div style="margin-top:8px"><b>' + esc(s.nazov) + '</b> <span class="csub" style="margin:0">' + (REP_ZDROJ_TXT[(us.komentareZdroj || {})[s.statKluc]] ? "· " + esc(REP_ZDROJ_TXT[us.komentareZdroj[s.statKluc]]) + " " : "") + '— text bloku „Čo čísla hovoria“, riadok = odrážka. Prázdne = automatický text z dát.</span>' +
      '<textarea rows="4" style="' + REP_TEXTAREA + '" placeholder="' + esc(s.komentarAuto) + '" onchange="repStatKomentarNastav(\'' + esc(s.statKluc) + '\', this.value)">' + esc(kom[s.statKluc] || "") + "</textarea></div>").join("") + "</div>";
}
function repStatVHlavnom(zap){ const vy = REP.cyklusObsah.vyber = REP.cyklusObsah.vyber || {}; vy.statVHlavnom = !!zap; repPrekresli(); }
function repStatStrany(K){ return repLayout(K.view, K.tema, null, { balik: "statistiky" }); }

// ── R18.13 Etapa 3: report len zo štatistík (bez plánu) ──────────────
// Report s obsah.druh = "stat" nemá plán ani registre: ide len zo vstupu
// štatistík, má vlastný stav ku dňu (vlastnú periodicitu) a porovnáva sa
// s predošlým reportom, ktorý štatistiky mal — úplným aj štatistickým.
// Model plánu je prázdny: čísla sú len zo štatistík, tým istým repStatModel.
function repJeLenStat(O){ return !!O && O.druh === "stat"; }
function repMaPlan(O){ return !!O && O.druh !== "stat"; }
function repMaStat(O){ return !!O && !!(O.vstupy || {}).stat; }
function repStatLenModel(stavKuDnu){
  return { stavKuDnu, cielovyTermin: null, program: { pct: null, metoda: "" }, skupiny: [], drahy: [], fazy: [],
    pocty: { ulohy: 0, drahy: 0, hotove: 0, nasadene: 0, oneskorene: 0, pomale: 0, prahPomaly: 0 }, dniDoKonca: null, prierez: {}, kriticka: null, lenStat: true };
}
// Profil programu bez plánu: názov, téma a štatistiky. Oblasti a fázy pribudnú
// návrhom z plánu, keď ho program dostane (repOtvorProfil).
function repProfilBezPlanu(){ return { schema: 1, bezPlanu: true, nazov: "", kod: "", jazyk: "sk", cielovyTermin: null, polia: { popis: {} }, fazy: [], skupiny: [], oblasti: [], metriky: {}, kpi: [], karty: [], tema: "clean", tokeny: {}, os: null }; }
// Návrh stavu ku dňu reportu len zo štatistík: posledný deň, ktorý dáta pokrývajú.
function repStatNavrhStavu(obsah){
  let d = "";
  for (const t of (obsah && obsah.tabulky) || []) if (repDatum(t.do) && t.do > d) d = t.do;
  return d;
}
// Automatický súhrn: veta za snímku z jej dlaždíc — tie isté čísla ako na strane.
function repStatNaratiV(snimky, stat){
  const r = [], oznacene = (snimky || []).some(s => !s.chyba && !s.vyvoj && (s.dlazdice || []).some(d => d.suhrn));
  const veta = d => d.popis + ": " + d.hodnota + (d.sub ? " (" + d.sub + ")" : "") + (d.zmena ? " · zmena " + d.zmena : "");
  for (const s of snimky || []) {
    if (r.length >= 6) break;
    if (s.chyba || s.vyvoj || !(s.dlazdice || []).length) continue;
    if (oznacene) {                                                  // dlaždice „do súhrnu“: číslo s vysvetlením a vývoj tej istej snímky
      const v = s.dlazdice.filter(d => d.suhrn), tr = s.dlazdice.find(d => d.tyzdnov != null && d.cislo != null && !d.suhrn);
      if (v.length) r.push(v.map(veta).join("; ") + (tr ? ". Vývoj: " + tr.hodnota + " — " + tr.sub : "") + ".");
      continue;
    }
    r.push(s.nazov + ": " + s.dlazdice.slice(0, 3).map(d => d.popis + " " + d.hodnota + (d.zmena ? " (" + d.zmena + ")" : "")).join(", ") + ".");
  }
  if (!r.length) return "Report nemá štatistické snímky s ukazovateľmi.";
  const Z = stat && stat.zmeny;
  if (Z && (snimky || []).some(s => (s.dlazdice || []).some(d => d.zmena))) r.push("Zmeny v zátvorkách sú oproti reportu k " + repDMR(Z.pred.stavKuDnu) + ".");
  return r.join("\n");
}
// Prvá strana reportu len zo štatistík: dlaždice, súhrn a zdroje dát. Dlaždice sú
// ukazovatele Prehľadu z profilu (typ „stat“), inak prvá dlaždica každej snímky.
function repStatSuhrnSnimka(stat, snimky, usudok, profil, zahrnuta){
  const M = stat.model, us = usudok || {}, pouzite = repStatPouziteTabulky(stat.nastavenie);
  const zProfilu = ((profil && profil.kpi) || []).filter(k => k && k.typ === "stat" && k.zap !== false).map(k => repStatKpi(k, stat));
  // ten istý ukazovateľ (popis aj hodnota) z viacerých snímok ide do súhrnu raz
  const sDl = (snimky || []).filter(s => !s.chyba && !s.vyvoj && (s.dlazdice || []).length), oznacene = sDl.some(s => s.dlazdice.some(d => d.suhrn));
  const prve = [].concat(...sDl.map(s => (oznacene ? s.dlazdice.filter(d => d.suhrn) : s.dlazdice.slice(0, 1)).map(d => Object.assign({}, d, { sub: d.sub || s.nazov }))));
  const dl = zProfilu.length ? zProfilu : prve.filter((d, i) => prve.findIndex(x => x.popis === d.popis && x.hodnota === d.hodnota) === i);
  const ruc = us.naratiV && String(us.naratiV.text || "").trim() ? String(us.naratiV.text).trim() : "";
  return { kluc: "stat:suhrn", typ: "statSuhrn", nazov: "Súhrn", zahrnuta, balik: "statistiky", vHlavnom: true, statKluc: "suhrn", dataDo: stat.rez, chyba: "", dlazdice: dl.slice(0, 5),
    naratiV: ruc || repStatNaratiV(snimky, stat), naratiVZdroj: ruc ? (us.naratiV.zdroj || "rucne") : "auto",
    zdroje: Object.values(M.tabulky).filter(t => pouzite.has(t.kluc)).map(t => ({ harok: t.harok, subor: t.subor || "", od: t.od || null, dataDo: t.dataDo || null })),
    zdroj: stat.zmeny ? "Zmena = oproti reportu k " + repDMR(stat.zmeny.pred.stavKuDnu) : "" };
}
// View reportu len zo štatistík: súhrn a snímky štatistík — tie isté repStatSnimky
// ako v úplnom reporte, všetky v hlavnom výstupe.
function repStatLenView(model, kontext){
  const p = kontext.profil, c = kontext.cyklus || {}, us = c.usudok || {}, vy = c.vyber || {};
  const vybrane = k => !(vy.snimky && vy.snimky[k] === false);
  const st = kontext.stat ? repStatSnimky(kontext.stat, us, vybrane, true) : [];
  const snimky = kontext.stat ? [repStatSuhrnSnimka(kontext.stat, st, us, p, vybrane("stat:suhrn"))].concat(st) : [];
  return { nazov: p.nazov || "", kod: p.kod || "", stavKuDnu: model.stavKuDnu, cielovyTermin: null, pocetUloh: 0, farby: (p.metriky && p.metriky.farby) || null, lenStat: true, snimky,
    manifest: snimky.map(s => ({ kluc: s.kluc, nazov: s.nazov, zahrnuta: s.zahrnuta, balik: s.balik })) };
}
REP_LAYOUTY.statSuhrn = function(s, view, T){
  const A = repPrvky(T);
  let y = repStatHlava(A, T, s, view, 1);
  if (s.dlazdice.length) y = repStatDlazdice(A, T, s.dlazdice, y);
  const gw = REP_CW * 0.64, tx = REP_L + gw + 0.3, tw = REP_CW - gw - 0.3, h = REP_STAT_DOLE - y;
  A.rect(REP_L, y, gw, h, { fill: T.panel, r: T.rounded ? 0.08 : 0 });
  A.rect(REP_L, y, 0.06, h, { fill: T.accent });
  A.text(REP_L + 0.22, y + 0.12, gw - 0.4, 0.28, "Čo čísla hovoria", { pt: 12, bold: true });
  const lh = 11 * 1.3 / 72;
  let ty = y + 0.54;
  for (const odsek of String(s.naratiV || "").split("\n").map(x => x.trim()).filter(Boolean)) {
    const r = repZalom(odsek, gw - 0.62, 11, false, T.font, 8);
    if (ty + r.length * lh > y + h - 0.3) break;
    A.rect(REP_L + 0.24, ty + lh / 2 - 0.03, 0.06, 0.06, { fill: T.accent });
    A.text(REP_L + 0.4, ty, gw - 0.62, r.length * lh, r, { pt: 11, valign: "t", lh: 1.3, color: T.text });
    ty += r.length * lh + 0.13;
  }
  if (s.naratiVZdroj === "auto") A.text(REP_L + 0.22, y + h - 0.26, gw - 0.4, 0.18, "Automatický text z dát", { pt: 7.5, italic: true, color: T.textTer });
  A.text(tx, y + 0.02, tw, 0.26, "Zdroje dát", { pt: 11, bold: true });
  let zy = y + 0.42;
  for (let i = 0; i < s.zdroje.length; i++) {
    const z = s.zdroje[i];
    if (zy + 0.46 > y + h - 0.2) { A.text(tx, zy, tw, 0.18, "+ ďalšie " + (s.zdroje.length - i) + " — všetky sú v dátach (XLSX)", { pt: 7.5, italic: true, color: T.textTer }); break; }
    A.text(tx, zy, tw, 0.2, repSkrat(z.harok, tw, 10, true, T.font), { pt: 10, bold: true });
    const kedy = z.dataDo ? (z.od ? repDMR(z.od) + " – " + repDMR(z.dataDo) : "do " + repDMR(z.dataDo)) : "";
    A.text(tx, zy + 0.2, tw, 0.18, repSkrat([z.subor, kedy].filter(Boolean).join(" · "), tw, 8.5, false, T.font), { pt: 8.5, color: T.textSec });
    zy += 0.48;
  }
  return [{ prvky: A.prvky, nadpis: s.nazov }];
};
// Štatistické body obsahu reportu: vlastná reťaz (trend.statBody) a body trendu
// plánu, ktoré niesli štatistiky. Jeden report = jeden bod (podľa stavu ku dňu).
function repStatBodyObsahu(po){
  const T = (po && po.trend) || {}, out = [];
  for (const b of (T.statBody || []).concat(T.body || []))
    if (b && b.stat && b.stavKuDnu && !out.some(x => x.stavKuDnu === b.stavKuDnu)) out.push({ stat: b.stat, statDo: repDatum(b.statDo) || b.stavKuDnu, stavKuDnu: b.stavKuDnu, popis: b.popis || "" });
  return out;
}
// Porovnanie štatistík nového reportu: predošlý report, ktorý štatistiky mal
// (po = jeho obsah), a jeho reťaz bodov — najviac 7 starších bodov.
function repPrenesStat(po, pred){
  const b = repStatBodReportu(po, pred);
  if (!b.stat) return null;
  const body = repStatBodyObsahu(po).filter(x => x.stavKuDnu < pred.stav_ku_dnu).concat([Object.assign({ stavKuDnu: pred.stav_ku_dnu, popis: "report k " + repDMR(pred.stav_ku_dnu) }, b)])
    .sort((x, y) => (x.stavKuDnu < y.stavKuDnu ? -1 : 1)).slice(-7);
  return { porovnanie: Object.assign({}, b, { statStav: pred.stav_ku_dnu, statCyklus: pred.id }), statBody: body };
}
// Zápis porovnania štatistík do obsahu reportu — nový report aj karta Porovnanie.
function repStatPorovnanieZapis(O, ps){
  O.porovnanie = Object.assign(O.porovnanie || {}, ps.porovnanie);
  O.trend = Object.assign(O.trend || {}, { statBody: ps.statBody });
  return O;
}
// Predošlé vstupy pre čipy „nový / nezmenený“: plán a registre z predošlého
// úplného reportu, štatistiky z predošlého reportu, ktorý ich mal. undefined =
// nie je s čím porovnať (alebo sa obsahy reportov ešte načítavajú).
function repVstupyPred(stav, id, O){
  const pp = repJeLenStat(O) ? null : repCyklusPred(stav, id, repMaPlan), ps = repCyklusPred(stav, id, repMaStat);
  if (!pp && !ps) return undefined;
  const V = Object.assign({}, pp ? (repObsahZCache(pp).vstupy || {}) : {});
  if (ps) V.stat = repObsahZCache(ps).vstupy.stat; else delete V.stat;
  return V;
}
// Všetky obsahy reportov programu — pred rozhodnutím, ktorý report je „predošlý“
// svojho druhu (druh je v šifrovanom obsahu, nie v zozname).
async function repObsahyVsetky(okrem){ for (const c of (REP.cykly || []).slice()) if (c.id !== okrem && !repObsahZCache(c)) await repObsahCyklu(c); }
// Názov hlavného výstupu reportu (tlačidlá, súbor, Výstupy projektu).
function repHlavnyNazov(K){ return K && K.lenStat ? "Štatistiky" : repAnJe(REP.profil) ? (repSablonaNazov(REP.profil) || "Report") : "Roadmapa"; }

// Obrazovky reportu len zo štatistík
function repStatLenUsudokHtml(K){
  const us = (REP.cyklusObsah.usudok || {}), su = K.view.snimky.find(s => s.typ === "statSuhrn");
  const nar = us.naratiV && us.naratiV.text ? us.naratiV.text : "";
  const zdroj = us.naratiV && REP_ZDROJ_TXT[us.naratiV.zdroj] && us.naratiV.zdroj !== "rucne" ? ' <span class="csub" style="margin:0">· ' + esc(REP_ZDROJ_TXT[us.naratiV.zdroj]) + "</span>" : "";
  const auto = su ? repStatNaratiV(K.view.snimky.filter(s => s !== su), K.stat) : "";
  return repAiNavrhHtml(K) + '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Súhrn</b>' + zdroj + '<div class="csub" style="margin:2px 0 6px">Text bloku „Čo čísla hovoria“ na prvej strane, riadok = odrážka. Prázdne pole = automatický text z dlaždíc snímok.</div>' +
    '<textarea rows="5" style="' + REP_TEXTAREA + '" placeholder="' + esc(auto) + '" onchange="repNastavNaratiV(this.value)">' + esc(nar) + "</textarea></div>" + repStatUsudokHtml(K);
}
function repStatLenExportHtml(K){
  const kon = REP.cyklus.stav === "koncept" && !REP.verziaSnimka;
  const L = repLayout(K.view, K.tema, null, { balik: "roadmapa" }), chyby = L.problemy, zam = chyby.length ? " disabled" : "";
  const E = REP.emlPrilohy = REP.emlPrilohy || { roadmapa: true, qa: true, pdf: false, xlsx: false };
  const btn = (druh, text, pri, dis) => '<button class="aabtn' + (pri ? " pri" : "") + '"' + (dis ? " disabled" : "") + ' onclick="repStiahni(\'' + druh + '\')">' + text + "</button>";
  const chk = (druh, text) => '<label style="display:flex;gap:4px;align-items:center"><input type="checkbox"' + (E[druh] ? " checked" : "") + ' onchange="REP.emlPrilohy.' + druh + '=this.checked"> ' + text + "</label>";
  return '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Kontrola pred exportom</b><div class="csub" style="margin:2px 0">' +
    (chyby.length ? '<span style="color:var(--neg)">' + chyby.length + " problémov rozloženia — PowerPoint, PDF a HTML sú zablokované.</span> " + esc(chyby.slice(0, 3).join("; "))
      : "Štatistiky " + L.strany.length + " strán — bez problémov rozloženia.") + "</div></div>" +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>Výstupy</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' +
    btn("roadmapa", "⬇ Štatistiky (PPTX)", true, chyby.length || !L.strany.length) + btn("pdf", "⬇ PDF", false, chyby.length || !L.strany.length) + btn("html", "⬇ HTML report", false, chyby.length) + btn("xlsx", "⬇ Dáta (XLSX)", false, false) + "</div>" +
    '<div class="csub" style="margin:6px 0 0">Report len zo štatistík: strany sú súhrn a snímky štatistík. XLSX nesie ukazovatele snímok, položky, dáta v čase a nálezy kontroly. HTML report obsahuje len strany reportu, nie vstupy.</div>' +
    '<div class="csub" style="margin:6px 0 0">' + (kon ? "Koncept nesie na každej strane vodoznak „PRACOVNÁ VERZIA“. Po uzavretí reportu sa výstupy skladajú z nemennej snímky." : "Výstupy sa skladajú z uzavretej snímky reportu.") + "</div></div>" +
    '<div class="card" style="padding:10px 14px;margin-bottom:10px"><b>E-mail pre Outlook</b><div class="csub" style="margin:2px 0 6px">Koncept .eml so súhrnom štatistík v tele a s prílohami. Adresáta doplníte v Outlooku.</div>' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:6px">' + chk("roadmapa", "Štatistiky (PPTX)") + chk("pdf", "PDF") + chk("xlsx", "XLSX") + "</div>" +
    '<button class="aabtn"' + zam + ' onclick="repStiahniEml()">✉ Stiahnuť e-mail (.eml)</button></div>' + repVystupyProjektuHtml(K) + (kon ? "" : repVstupyPouziteHtml()) +
    (kon && repMozemPisat() ? '<div class="card" style="padding:10px 14px"><b>Uzavrieť report</b><div class="csub" style="margin:2px 0 6px">Uzavretím sa súbor štatistík, úsudok a výber strán zamknú do snímky. Zmena potom znamená znova otvoriť a novú verziu.</div><button class="aabtn"' + zam + ' onclick="repUzavri()">Uzavrieť report</button></div>' : "");
}
// XLSX reportu len zo štatistík: prehľad, hárky štatistík a nálezy kontroly.
function repStatLenXlsx(X, K){
  const wb = X.utils.book_new(), su = K.view.snimky.find(s => s.typ === "statSuhrn");
  const p = [["Program", K.view.nazov || ""], ["Druh reportu", "len štatistiky"], ["Stav ku dňu", repXlsxDatum(K.view.stavKuDnu)], ["Dáta do", repXlsxDatum(K.stat.rez)]];
  if (K.stat.zmeny) p.push(["Porovnanie s reportom k", repXlsxDatum(K.stat.zmeny.pred.stavKuDnu)]);
  if (su) p.push([], [su.naratiVZdroj === "auto" ? "Súhrn (automatický)" : "Súhrn", su.naratiV]);
  X.utils.book_append_sheet(wb, repXlsxHarok(X, ["Údaj", "Hodnota"], p, [30, 100]), "Prehľad");
  for (const [meno, ws] of repStatXlsxHarky(X, K.stat, K.view)) X.utils.book_append_sheet(wb, ws, meno);
  X.utils.book_append_sheet(wb, repXlsxHarok(X, ["Zdroj", "Kód", "Popis"], repNaOpravu(K, K.protokoly || {}), [16, 18, 100]), "Kontrola dát");
  return wb;
}
function repStatLenEmlSprava(K){
  const view = K.view, su = view.snimky.find(s => s.typ === "statSuhrn"), body = [];
  if (su) body.push(["Štatistiky k " + repDMR(view.stavKuDnu) + (K.stat.rez && K.stat.rez !== view.stavKuDnu ? " (dáta do " + repDMR(K.stat.rez) + ")" : ""), String(su.naratiV || "").split("\n").map(x => x.trim()).filter(Boolean)]);
  const text = body.map(([n, r]) => n + "\n" + r.map(x => (r.length > 1 ? "• " : "") + x).join("\n")).join("\n\n") + "\n";
  const html = '<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt">' + body.map(([n, r]) => "<p><b>" + repEsc(n) + "</b></p>" +
    (r.length > 1 ? "<ul>" + r.map(x => "<li>" + repEsc(x) + "</li>").join("") + "</ul>" : "<p>" + repEsc(r[0] || "") + "</p>")).join("") + "</div>";
  return { predmet: (view.nazov || "Program") + " — štatistiky k " + repDMR(view.stavKuDnu), text, html };
}
// Uzavretý report len zo štatistík: čo sa zmenilo = dlaždice so zmenou oproti minulému reportu.
function repStatLenZmenyHtml(K){
  const Z = K.stat && K.stat.zmeny, r = [];
  if (!Z) return '<section class="card rep-obd-k" aria-labelledby="repObdZm"><h3 id="repObdZm">Čo sa zmenilo</h3><div class="csub" style="margin:0">Report nemal porovnanie so starším reportom so štatistikami — zmeny v ňom nie sú.</div></section>';
  for (const s of K.view.snimky) if (s.typ !== "statSuhrn" && !s.vyvoj) for (const d of s.dlazdice || []) if (d.zmena && r.length < 12) r.push([d.zmena, d.popis + " — " + s.nazov + " (" + d.hodnota + ")"]);
  return '<section class="card rep-obd-k" aria-labelledby="repObdZm"><h3 id="repObdZm">Čo sa zmenilo od ' + esc(repDMR(Z.pred.stavKuDnu)) + "</h3>" +
    '<div class="csub" style="margin:0 0 6px">Tie isté čísla ako na dlaždiciach strán reportu.</div>' +
    (r.map(x => '<div class="rep-obd-zm"><b>' + esc(String(x[0])) + "</b><span>" + esc(x[1]) + "</span></div>").join("") || '<div class="csub" style="margin:0">Žiadny ukazovateľ nemá porovnateľnú zmenu.</div>') + "</section>";
}
function repStatLenMobilHtml(K){
  const su = K.view.snimky.find(s => s.typ === "statSuhrn"), kpi = su ? su.dlazdice : [];
  return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">' + kpi.map(k => '<div class="card" style="padding:8px 10px"><div class="csub" style="margin:0">' + esc(k.popis) + '</div><b style="font-size:20px">' + esc(k.hodnota) + "</b>" +
    (k.zmena ? ' <span class="csub" style="margin:0">' + esc(k.zmena) + "</span>" : "") + "</div>").join("") + "</div>" +
    '<div class="card" style="padding:10px 12px"><b>Čo čísla hovoria</b>' + (String((su && su.naratiV) || "").split("\n").filter(x => x.trim()).map(x => '<div style="padding:4px 0;border-top:1px solid var(--line)">' + esc(x) + "</div>").join("") || '<div class="csub">Nič.</div>') + "</div>";
}
// Karta Porovnanie reportu len zo štatistík: s čím sa porovnáva a body vývoja.
function repStatLenPorovnanieHtml(){
  const O = REP.cyklusObsah, pis = REP.cyklus.stav === "koncept" && !REP.verziaSnimka && repMozemPisat();
  const body = repStatBodyObsahu(O).filter(b => b.stavKuDnu < REP.cyklus.stav_ku_dnu);
  return '<div class="card" style="padding:10px 14px;margin-top:10px"><b>Porovnanie a vývoj</b><div class="csub" style="margin:2px 0 6px">Štatistiky sa porovnávajú s predošlým reportom, ktorý ich mal — tým istým výpočtom nad jeho dátami, k jeho „Dáta do“. Nový report si porovnanie prevezme pri založení.</div>' +
    (REP.porovnanieChyba ? '<div style="color:var(--neg);font-size:12px;margin-bottom:6px">Vstup porovnania sa nenačítal: ' + esc(REP.porovnanieChyba) + "</div>" : "") +
    repStatPorovnanieRiadok(pis) +
    '<div class="csub" style="margin:6px 0 0">' + (body.length ? "Strana Vývoj ukazovateľov: " + esc(body.map(b => repDMR(b.stavKuDnu)).join(", ")) + " + tento report (zobrazí sa posledných " + REP_STAT_BODOV + ")." : "Vývoj po reportoch pribudne od druhého reportu so štatistikami.") + "</div></div>";
}
// Kontext reportu len zo štatistík (repKontextCyklu): prázdny model plánu, štatistiky
// tým istým repStatKontext ako v úplnom reporte.
function repStatLenKontext(O, P, V){
  const obsah = V.stat && REP.plany[V.stat] ? REP.plany[V.stat] : null, stav = REP.cyklus.stav_ku_dnu;
  if (!obsah || !P) return null;
  const stat = repStatKontext(obsah, P, O.usudok, stav, repJeSviatokFn(), { body: repStatBodyCyklu(O), cache: repStatPamat(V.stat) });
  if (!stat) return null;
  const model = repStatLenModel(stav), view = repStatLenView(model, { profil: P, cyklus: O, stat });
  const v = REP.vstupy.find(x => x.id === V.stat);
  return { lenStat: true, model, view, an: null, stat, kontroly: [], ct: null, dep: null, il: null, qa: null, zmeny: null, trend: null, zmenyRegistrov: null, baseline: null,
    usudok: O.usudok || {}, protokoly: v ? { stat: v.protokol } : {}, registreVerzie: {}, tema: O.tema || P.tema || "clean" };
}
// Profil na úpravu: uložený; bez neho návrh z plánu, bez plánu profil len so
// štatistikami. Profil programu bez plánu, ktorý medzitým plán dostal, sa doplní
// návrhom z plánu — názov, téma, štatistiky a súhlas s návrhom textov ostávajú.
function repProfilNaUpravu(profil, plan, stat, meno){
  if (profil && !(profil.bezPlanu && plan)) return JSON.parse(JSON.stringify(profil));
  if (profil) { const p = JSON.parse(JSON.stringify(profil)); return Object.assign(repProfilNavrh(plan), { nazov: p.nazov, kod: p.kod, tema: p.tema }, p.statistiky ? { statistiky: p.statistiky } : {}, p.aiNavrhy ? { aiNavrhy: true } : {}); }
  if (plan) return Object.assign(repProfilNavrh(plan), meno);
  return Object.assign(repProfilBezPlanu(), meno, stat ? { statistiky: repStatNavrh(stat, null) } : {});
}
async function repNavrhStavuStat(id){
  try { return repStatNavrhStavu(await repNacitajVstup(id)); }
  catch (e) { console.error("Reporting: návrh stavu ku dňu zo štatistík", e); return ""; }
}
// Nový report: úplný (plán, registre, štatistiky) alebo len zo štatistík.
function repNovyMoznyPlny(){ return !!repPosledny("plan") && !!REP.profil && !REP.profil.bezPlanu; }
async function repNovyDruh(druh){
  const N = REP.novy;
  if (!N || (druh === "plny" && !repNovyMoznyPlny()) || (druh === "stat" && !repPosledny("stat"))) return;
  N.druh = druh; N.porovnanie = "pred";
  if (!N.stavRucne) { const n = druh === "stat" ? (N.vstupy.stat ? await repNavrhStavuStat(N.vstupy.stat) : "") : (N.vstupy.plan ? await repNavrhStavu(N.vstupy.plan) : ""); if (n) N.stav = n; }
  repPrekresli();
}
function repNovyDruhHtml(){
  const N = REP.novy, plny = repNovyMoznyPlny(), stat = !!repPosledny("stat");
  if (!stat) return "";
  if (!plny) return '<div class="rep-poznamka" role="note"><div><b>Report len zo štatistík.</b> ' + (repPosledny("plan") ? "Program má plán, ale profil je zatiaľ bez oblastí a fáz — úplný report bude možný po doplnení profilu (Nastavenie programu → Upraviť profil)." : "Program nemá plán — strany reportu sú súhrn a snímky štatistík.") + "</div></div>";
  const volba = (hod, nadpis, popis) => '<label class="rep-volba' + (N.druh === hod ? " on" : "") + '"><input type="radio" name="repNovyDruh" value="' + hod + '"' + (N.druh === hod ? " checked" : "") +
    ' onchange="repNovyDruh(this.value)"><span><b>' + nadpis + '</b><br><span class="csub" style="margin:0">' + popis + "</span></span></label>";
  return '<section class="card rep-novy-sek" aria-labelledby="repNovyH0"><div class="rep-novy-h"><h3 id="repNovyH0">Druh reportu</h3></div><div class="rep-volby" role="radiogroup" aria-label="Druh reportu">' +
    volba("plny", "Úplný report", "plán, registre a štatistiky") + volba("stat", "Len štatistiky", "bez plánu — vlastný stav ku dňu, napríklad týždenne medzi úplnými reportmi") + "</div></section>";
}
// Porovnanie v novom reporte len zo štatistík: predošlý report so štatistikami alebo nič.
function repNovyStatPorHtml(N, pred){
  if (N.porovnanie !== "bez" && !pred) N.porovnanie = "bez";
  if (N.porovnanie !== "bez") N.porovnanie = "pred";
  const Op = pred ? repObsahZCache(pred) : null, ps = Op ? repPrenesStat(Op, pred) : null;
  const volba = (hod, nadpis, popis) => '<label class="rep-volba' + (N.porovnanie === hod ? " on" : "") + '"><input type="radio" name="repNovyPor" value="' + hod + '"' + (N.porovnanie === hod ? " checked" : "") +
    ' onchange="repNovyPorovnanie(this.value)"><span><b>' + nadpis + '</b><br><span class="csub" style="margin:0">' + popis + "</span></span></label>";
  return '<section class="card rep-novy-sek" aria-labelledby="repNovyH3"><div class="rep-novy-h"><span class="rep-krok-c" aria-hidden="true">3</span><h3 id="repNovyH3">Porovnať s</h3></div>' +
    (!pred ? '<div class="csub" style="margin:0">Pred týmto dátumom program report so štatistikami nemá — report bude bez zmien a bez strany Vývoj ukazovateľov. Porovnanie pribudne od druhého reportu.</div>'
      : '<div class="rep-volby" role="radiogroup" aria-label="Porovnanie">' + volba("pred", "Predošlým reportom so štatistikami", esc(repNazovSDatumom(pred)) + (repJeLenStat(Op) ? " · len štatistiky" : " · úplný report")) +
        volba("bez", "Bez porovnania", "report bez zmien oproti minulému reportu") + "</div>" +
        (ps && N.porovnanie === "pred" ? '<div class="csub" style="margin:8px 0 0">Vývoj ukazovateľov (stĺpce): ' + esc(ps.statBody.map(b => repDMR(b.stavKuDnu)).join(", ")) + " + tento report.</div>" : "")) + "</section>" +
    (pred && repJeLenStat(Op) ? '<section class="card rep-novy-sek rep-novy-pren" aria-labelledby="repNovyH4"><h3 id="repNovyH4">Z reportu ' + esc(repNazovSDatumom(pred)) + ' sa prevezme</h3><div class="csub" style="margin:2px 0 0">Výber strán a téma. Čísla, súhrn a komentáre sa počítajú nanovo z nových dát.</div></section>' : "");
}
function repVystupNazov(d, K){ return d === "roadmapa" && K && K.lenStat ? "Štatistiky" : REP_VYSTUP_NAZVY[d]; }

// ── R18.14 Návrh komentárov štatistík modelom ───────────────────────
// Modelu idú len čísla snímok štatistík a názvy, ktoré sú v profile programu:
// názvy snímok a ukazovateľov a položky, skupiny a miery z číselníka. Položka
// mimo číselníka sa neposiela (ostáva len v počte a súčte). Bez uloženého
// nastavenia štatistík v profile blok nejde vôbec — server nemá zoznam názvov,
// ktoré smie pustiť. Server vstup postaví nanovo (repAiStatServer v edge b2b);
// nové pole bloku = appka aj edge.
function repStatAiMena(S){
  const meno = x => String((x && x.nazov) || "").trim() || String((x && x.zdroj) || "").trim();
  return { polozky: new Set(((S && S.ciselnik) || []).map(meno).filter(Boolean)),
    skupiny: new Set(((S && S.ciselnik) || []).map(x => String((x && x.skupina) || "").trim()).filter(Boolean).concat(["Bez skupiny"])),
    miery: new Set(((S && S.miery) || []).map(meno).filter(Boolean)) };
}
// Prečo blok štatistík modelu nejde (prázdny reťazec = ide).
function repStatAiPrekazka(K){
  if (!K.stat) return "report nemá štatistické dáta";
  if (K.stat.auto) return "štatistiky idú podľa automatického návrhu zo súborov — názvy položiek sa modelu posielajú len z číselníka uloženého v profile (Nastavenie programu → Štatistiky)";
  return "";
}
function repStatAiVstup(K){
  if (repStatAiPrekazka(K)) return null;
  const st = K.stat, S = st.nastavenie, mena = repStatAiMena(S), Z = st.zmeny || null, defs = {}, snimky = [];
  for (const d of repStatZapnuteSnimky(S)) defs[d.kluc] = d;
  const typy = { statPrehlad: "prehlad", statTabulka: "tabulka", statRebricek: "rebricek" };
  for (const s of K.view.snimky) {
    const d = defs[s.statKluc];
    if (!d || !typy[s.typ] || s.chyba || s.vyvoj || s.zahrnuta === false || snimky.length >= 12) continue;
    const z = { kluc: d.kluc, nazov: s.nazov, typ: typy[s.typ], dataDo: s.dataDo || null,
      ukazovatele: (s.dlazdice || []).map((u, j) => ({ i: j, nazov: u.popis, druh: ((d.dlazdice || [])[j] || {}).typ || "sucet", hodnota: u.cislo, zmena: u.delta == null ? null : u.delta })).filter(u => u.hodnota != null) };
    if (s.typ === "statRebricek" && s.graf && s.graf.spolu && !s.graf.pomer) {     // pomer k základu má iné „podiely“ než rebríček — modelu idú len jeho ukazovatele
      const G = s.graf, zn = n => mena[G.podla].has(n), R = z.rebricek = { podla: G.podla, spolu: G.spolu, pocet: G.pocet, bezZaznamu: G.nulove,
        top: G.pruhy.filter(p => !p.ostatne && zn(p.nazov)).slice(0, 8).map(p => ({ nazov: p.nazov, hodnota: p.v, podiel: p.pct, zmena: p.d == null ? null : p.d, nove: !!p.nove })) };
      if (G.zmena) R.zmena = { spolu: G.zmena.spolu.d, pred: G.zmena.spolu.pred, rast: G.zmena.rast.filter(x => zn(x.nazov)).slice(0, 3).map(x => ({ nazov: x.nazov, o: x.d })),
        pokles: G.zmena.pokles.filter(x => zn(x.nazov)).slice(0, 3).map(x => ({ nazov: x.nazov, o: x.d })), nove: G.zmena.nove.filter(zn).slice(0, 5) };
    }
    if (z.ukazovatele.length || z.rebricek) snimky.push(z);              // snímka bez čísel modelu nič nepovie (server ju zahodí tiež)
  }
  return snimky.length ? { dataDo: st.rez || null, porovnanieOd: Z ? Z.pred.stavKuDnu : null, snimky } : null;
}
// Text návrhu, v ktorom riadok = odrážka (komentár štatistík, súhrn štatistického reportu).
function repAiRiadky(x, max){ return String(x == null ? "" : x).split("\n").map(r => r.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n").slice(0, max); }
// Komentáre štatistík z odpovede modelu: len snímky s blokom „Čo čísla hovoria“
// (rebríček a prehľad s grafom), ktoré report má.
function repStatAiZOdpovede(n, K){
  const reb = new Set(((K.view || {}).snimky || []).filter(s => s.balik === "statistiky" && !s.chyba && s.graf && s.komentarAuto != null).map(s => s.statKluc)), out = {};
  for (const d of (n && Array.isArray(n.stat) ? n.stat : [])) { const k = String((d && d.snimka) || ""); if (reb.has(k) && !out[k]) { const t = repAiRiadky(d.komentar, 600); if (t) out[k] = t; } }
  return out;
}
