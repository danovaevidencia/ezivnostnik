// eŠkola — offline (scope /skola/, NAVRH_SKOLA §9.1).
// VERZIA = SKOLA_VERZIA v index.html (stráži dev/run_testy.js); zvyšuje sa pri
// KAŽDEJ zmene v skola/ — statika (ikony, manifest) ide z cache, kým sa nezmení.
// Push pripomienky (S3): obsah šifruje a posiela edge funkcia skola-push.
const VERZIA = "2026.12.10-AK";
const CACHE  = "skola-" + VERZIA;
const KOD = ["skola_jadro.js", "obsah_spolocne.js", "skola_ucet.js", "obsah_mat.js", "obsah_sjl.js"];
// Knižnica účtu (supabase-js v presnej verzii, skola_ucet.js): z cache, inak zo
// siete a uložiť — prihlásené dieťa tak otvorí lekciu aj bez internetu. V ZAKLAD
// nie je: inštalácia nesmie padnúť na výpadku CDN a bez účtu ju netreba.
const KNIZNICA = /^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@\d+\.\d+\.\d+\//;
// Po inštalácii je offline celá škola, aj predmet, ktorý ešte nebol otvorený.
const ZAKLAD = [
  "./", "./index.html", "./manifest.webmanifest", "./ikona.svg",
  "./icon-192.png", "./icon-512.png", "./maskable-192.png", "./maskable-512.png", "./apple-touch-icon.png",
  ...KOD.map(f => "./" + f + "?v=" + encodeURIComponent(VERZIA)),
];

const doplnZaklad = async () => {
  const c = await caches.open(CACHE);
  for (const u of ZAKLAD) {
    if (await c.match(u)) continue;
    try { await c.add(new Request(u, { cache: "no-store" })); } catch (e) { console.error("skola sw: nestiahol som " + u, e); }
  }
};

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ZAKLAD.map(u => new Request(u, { cache: "no-store" })))).then(() => self.skipWaiting()));
});

// Maže LEN svoje staré cache („skola-…“). CacheStorage je spoločný pre celý
// origin — cudzie cache (eživnostník, hry) nie sú naše.
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("skola-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // písma: z cache, inak zo siete a uložiť (ako hry/sw.js)
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || KNIZNICA.test(req.url)) {
    e.respondWith(caches.match(req).then(z => z || fetch(req).then(r => {
      if (r.ok || r.type === "opaque") { const k = r.clone(); caches.open(CACHE).then(c => c.put(req, k)); }
      return r;
    })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Kód (stránka, .js, .html): NAJPRV SIEŤ — oprava sa prejaví hneď; offline posledná kópia.
  const jeKod = req.mode === "navigate" || url.pathname.endsWith(".js") || url.pathname.endsWith(".html") || url.pathname.endsWith("/");
  if (jeKod) {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) {
          const k = r.clone();
          caches.open(CACHE).then(c => c.put(req.mode === "navigate" ? "./index.html" : req, k));
          // iná appka na tom istom origine mohla našu cache zmazať — doplniť
          if (req.mode === "navigate") e.waitUntil(doplnZaklad());
        }
        return r;
      } catch (_) {
        const z = req.mode === "navigate"
          ? await caches.match("./index.html")
          : await caches.match(req) || await caches.match(req, { ignoreSearch: true });
        return z || new Response("eŠkola je offline a túto časť ešte nemá uloženú.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }
  // Statika (ikony, manifest): najprv cache — leží tam, kým sa nezmení VERZIA.
  e.respondWith(caches.match(req).then(z => z || fetch(req).then(r => {
    if (r.ok && r.type === "basic") { const k = r.clone(); caches.open(CACHE).then(c => c.put(req, k)); }
    return r;
  }).catch(() => new Response("", { status: 504 }))));
});

// Push pripomienka: {titulok, text, tag, url} (skola-push). Rovnaký tag nahradí
// staršiu pripomienku, nech sa nehromadia.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { text: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(String(d.titulok || "eŠkola 🦉"), {
    body: String(d.text || "Dnešná lekcia ťa čaká."), tag: String(d.tag || "skola"),
    icon: "./icon-192.png", lang: "sk", data: { url: d.url || "./" },
  }));
});

// Klik na pripomienku: otvorená eŠkola sa vynorí, inak sa otvorí (domov dieťaťa).
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const scope = self.registration.scope;
  let ciel = new URL((e.notification.data && e.notification.data.url) || "./", scope).href;
  if (!ciel.startsWith(scope)) ciel = scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(okna => {
    for (const o of okna) if (o.url.startsWith(scope) && "focus" in o) return o.focus();
    return self.clients.openWindow(ciel);
  }));
});
