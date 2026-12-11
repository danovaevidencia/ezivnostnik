// ═══════════════════════════════════════════════════════════════════════════
//  admin_skola.js — Škola → schvaľovanie rodičov (admin_117, NAVRH_SKOLA §7.1)
//
//  Prístup k denným lekciám s účtom a k pokroku má len rodič v zozname
//  skola_rodicia; tu ho admin pridá/odoberie. Dáta len cez admin RPC
//  (skola_admin_zoznam / _schval / _odober — všetky žiadajú druhý faktor,
//  zásah zapisuje server do admin_log). Používa globálne sb, esc, adminVstup,
//  adminPocet z admin.html. Odobratie vezme len prístup, dáta profilov ostávajú.
// ═══════════════════════════════════════════════════════════════════════════
let _skAdm = { rodicia: [], cakajuci: [], odoberPotvrd: "" };

function skAdmCas(x){
  return x ? new Date(x).toLocaleString("sk-SK", { day:"numeric", month:"numeric", year:"numeric", hour:"2-digit", minute:"2-digit" }) : "–";
}
function skAdmSprava(t, chyba){
  const el = document.getElementById("skAdmSprava");
  if(el){ el.textContent = t || ""; el.style.color = chyba ? "var(--neg)" : "var(--accent2)"; }
}

async function nacitajSkolaAdmin(){
  const telo = document.getElementById("skAdmBody");
  if(telo && !_skAdm.rodicia.length && !_skAdm.cakajuci.length) telo.innerHTML = '<div class="loading">Načítavam…</div>';
  const { data, error } = await sb.rpc("skola_admin_zoznam");
  if(error){ if(telo) telo.innerHTML = '<div class="warnTxt">Chyba: ' + esc(error.message) + '</div>'; return; }
  _skAdm.rodicia = (data && data.rodicia) || [];
  _skAdm.cakajuci = (data && data.cakajuci) || [];
  _skAdm.odoberPotvrd = "";
  adminPocet("skola", _skAdm.cakajuci.length);
  skAdmKresli();
}

function skAdmKresli(){
  const telo = document.getElementById("skAdmBody");
  if(!telo) return;
  telo.onclick = skAdmKlik;
  const cak = _skAdm.cakajuci.map(x =>
    '<tr><td>' + esc(x.email || "—") + '</td><td class="r">' + esc(skAdmCas(x.kedy)) + '</td>'
    + '<td class="r"><button class="btn" style="width:auto;padding:6px 12px" data-sk="schval" data-email="' + esc(x.email || "") + '">Schváliť</button></td></tr>').join("");
  const rod = _skAdm.rodicia.map(x =>
    '<tr><td>' + esc(x.email || "—")
    + (x.poznamka ? '<br><span class="muted" style="font-size:12px">' + esc(x.poznamka) + '</span>' : "")
    + '</td><td class="r">' + esc(String(x.profilov || 0)) + '</td><td class="r">' + esc(skAdmCas(x.kedy)) + '</td>'
    + '<td class="r"><button class="rowbtn" data-sk="odober" data-id="' + esc(x.user_id) + '" data-email="' + esc(x.email || "") + '">Odobrať</button></td></tr>').join("");
  telo.innerHTML =
    '<div class="hint">Prístup k <b>Denným lekciám s účtom</b> a k uloženému pokroku má len rodič na zozname. Voľný tréning a Látka idú aj bez účtu. Odobratie vezme prístup — dáta profilov ostávajú (vymaže ich len zrušenie účtu).</div>'
    + '<h3 style="margin:14px 0 6px">Čaká na schválenie (' + _skAdm.cakajuci.length + ')</h3>'
    + (cak
        ? '<div style="overflow-x:auto"><table><thead><tr><th>E-mail</th><th class="r">Registrácia</th><th></th></tr></thead><tbody>' + cak + '</tbody></table></div>'
        : '<div class="muted">Nikto nečaká — noví rodičia sa objavia po potvrdení e-mailu z registrácie do školy.</div>')
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:18px 0 6px">'
    + '<h3 style="margin:0">Schválení rodičia (' + _skAdm.rodicia.length + ')</h3><div style="flex:1"></div>'
    + '<button class="rowbtn" data-sk="pridaj">Schváliť podľa e-mailu…</button>'
    + '<span id="skAdmSprava" style="font-size:12.5px"></span></div>'
    + (rod
        ? '<div style="overflow-x:auto"><table><thead><tr><th>E-mail</th><th class="r">Profilov</th><th class="r">Pridaný</th><th></th></tr></thead><tbody>' + rod + '</tbody></table></div>'
        : '<div class="muted">Zatiaľ nikto. Schváľ čakajúci účet alebo pridaj podľa e-mailu.</div>');
}

async function skAdmSchval(email){
  const e = String(email || "").trim();
  if(!e) return;
  skAdmSprava("Schvaľujem…");
  const { data, error } = await sb.rpc("skola_admin_schval", { p_email: e, p_poznamka: null });
  if(error){ skAdmSprava("Chyba: " + error.message, true); return; }
  const stav = data && data.stav;
  const hlas = { pridany:"Schválené.", uz_ma:"Účet už na zozname je.", nepotvrdeny:"Účet ešte nepotvrdil e-mail.", ziadny_ucet:"Taký účet neexistuje." };
  await nacitajSkolaAdmin();
  skAdmSprava(hlas[stav] || ("Stav: " + stav), stav === "ziadny_ucet" || stav === "nepotvrdeny");
}

async function skAdmPridaj(){
  const email = await adminVstup({ nadpis:"Schváliť rodiča podľa e-mailu", popis:"E-mail potvrdeného účtu. Pridá sa do zoznamu školy.", pole:"E-mail", tlacidlo:"Schváliť" });
  if(email == null) return;
  await skAdmSchval(email);
}

async function skAdmOdober(id, email){
  if(_skAdm.odoberPotvrd !== id){ _skAdm.odoberPotvrd = id; skAdmSprava("Odobrať prístup pre " + (email || id) + "? Ťukni Odobrať ešte raz.", true); return; }
  _skAdm.odoberPotvrd = "";
  const { data, error } = await sb.rpc("skola_admin_odober", { p_user_id: id });
  if(error){ skAdmSprava("Chyba: " + error.message, true); return; }
  await nacitajSkolaAdmin();
  skAdmSprava((data && data.odobrany) ? "Prístup odobraný." : "Nebol na zozname.");
}

const SK_AKCIE = {
  schval: (el) => skAdmSchval(el.dataset.email),
  odober: (el) => skAdmOdober(el.dataset.id, el.dataset.email),
  pridaj: () => skAdmPridaj(),
};
function skAdmKlik(e){
  const el = e.target && e.target.closest ? e.target.closest("[data-sk]") : null;
  if(!el || !SK_AKCIE[el.dataset.sk]) return;
  SK_AKCIE[el.dataset.sk](el);
}
