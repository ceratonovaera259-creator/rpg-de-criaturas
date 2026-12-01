// Gerado por ferramentas/publicar.py — versão 3.0-parte1+2.0-parte13
// Busca sempre a versão nova na internet primeiro; sem internet, usa a cópia guardada no aparelho.
const CACHE = "rpg-3.0-parte1+2.0-parte13";
const ARQUIVOS = ["./", "css/estilo.css", "dados/criaturas.json", "dados/golpes.json", "dados/mapa.json", "dados/missoes.json", "dados/tipos.json", "dados/versao.json", "icones/icone-192.png", "icones/icone-512.png", "index.html", "js/ambiente.js", "js/api.js", "js/arvores.js", "js/batalha.js", "js/bolsa.js", "js/cenarios.js", "js/construcoes.js", "js/efeitos.js", "js/main.js", "js/mapa.js", "js/moradores.js", "js/motor.js", "js/personagem.js", "js/sobrenatural.js", "js/som.js", "js/sprites.js", "manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  // arquivos do próprio jogo: pede sempre a versão mais nova (o "?_=" fura a cópia guardada pelo GitHub)
  const url = new URL(e.request.url);
  const doJogo = url.origin === location.origin;
  if (doJogo) url.searchParams.set("_", Date.now());
  e.respondWith(
    fetch(doJogo ? url.href : e.request, { cache: "no-store" })
      .then((r) => {
        if (r.ok && new URL(e.request.url).origin === location.origin) {
          const copia = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./")))
  );
});
