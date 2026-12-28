// Gerado por ferramentas/publicar.py — versão 6.2
// Busca sempre a versão nova na internet primeiro; sem internet, usa a cópia guardada no aparelho.
const CACHE = "rpg-6.2";
const ARQUIVOS = ["./", "css/estilo.css", "dados/criaturas.json", "dados/diario.json", "dados/golpes.json", "dados/mapa.json", "dados/missoes.json", "dados/tipos.json", "dados/versao.json", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-recorte-512.png", "img/pc-dragao.webp", "img/pc-frente.webp", "img/pc-fundo.webp", "img/pc-heroi-aeshren.webp", "img/pc-heroi-sanjo.webp", "img/pc-heroi-tharion.webp", "img/pc-heroi-velkram.webp", "img/pc-heroi.webp", "img/pc-parceiros.webp", "img/pc-ser-aeshren.webp", "img/pc-ser-sanjo.webp", "img/pc-ser-tharion.webp", "img/pc-ser-velkram.webp", "img/pc-titulo.webp", "index.html", "js/acabamento.js", "js/ajustes.js", "js/ambiente.js", "js/api.js", "js/arvores.js", "js/batalha.js", "js/bichos3d.js", "js/bolsa.js", "js/cenarios.js", "js/construcoes.js", "js/creditos.js", "js/dia.js", "js/diario.js", "js/dragoes3d.js", "js/efeitos.js", "js/elementos.js", "js/escolha.js", "js/ficha.js", "js/finos.js", "js/fotos.js", "js/gente.js", "js/herois.js", "js/inicio.js", "js/main.js", "js/mapa.js", "js/moradores.js", "js/motor.js", "js/oficina-trabalho.js", "js/oficina.js", "js/opcoes.js", "js/personagem.js", "js/pincel.js", "js/pintor-trabalho.js", "js/pintor.js", "js/primeira.js", "js/progresso.js", "js/relevo.js", "js/retrato.js", "js/seres3d.js", "js/sobrenatural.js", "js/som.js", "js/sprites.js", "js/tinta.js", "js/voxels.js", "manifest.webmanifest"];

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
