// Gera sprites pixel art das criaturas de forma procedural (sem imagens).
// Cada espécie tem sempre o mesmo desenho, derivado do nome + cor do JSON.

function hashTexto(s) {
  let h = 2166136261 >>> 0;
  for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1;
}

function gerador(seed) {
  let s = seed;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export function ajustarCor(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const canal = (v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${canal(n >> 16 & 255)},${canal(n >> 8 & 255)},${canal(n & 255)})`;
}

const cacheMascaras = new Map();

function mascara(especie, estagio) {
  const chave = especie + estagio;
  if (cacheMascaras.has(chave)) return cacheMascaras.get(chave);
  const tam = 8 + estagio * 2;           // estágios maiores = criatura maior e mais detalhada
  const meio = tam / 2;
  const rnd = gerador(hashTexto(especie));
  const m = Array.from({ length: tam }, () => Array(tam).fill(0));

  for (let y = 1; y < tam - 1; y++) {
    for (let x = 1; x < meio; x++) {
      const dx = (meio - x) / meio;
      const dy = Math.abs(y - tam * 0.55) / (tam / 2);
      if (rnd() < 0.95 - (dx * 0.55 + dy * 0.6)) {
        const v = rnd() < 0.25 ? 2 : 1;      // 2 = mancha/detalhe
        m[y][x] = v; m[y][tam - 1 - x] = v;
      }
    }
  }
  // Corpo central garantido
  for (let y = Math.floor(tam * 0.3); y < Math.floor(tam * 0.85); y++) {
    m[y][meio - 1] ||= 1; m[y][meio] ||= 1;
  }
  // Olhos
  const yo = Math.floor(tam * 0.42), xo = meio - 2;
  for (const x of [xo, tam - 1 - xo]) {
    m[yo][x] = 3;
    for (const [ax, ay] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) m[yo + ay][x + ax] ||= 1;
  }
  cacheMascaras.set(chave, m);
  return m;
}

export function desenharCriatura(canvas, especie, info) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const m = mascara(especie, info.estagio || 1);
  const tam = m.length;
  const px = Math.floor(canvas.width / (tam + 2));
  const off = Math.floor((canvas.width - px * tam) / 2);
  const cor = info.cor;
  const contorno = ajustarCor(cor, 0.35);
  const cheio = (x, y) => y >= 0 && y < tam && x >= 0 && x < tam && m[y][x] > 0;

  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const v = m[y][x];
      let c = null;
      if (v === 0) {
        if (cheio(x + 1, y) || cheio(x - 1, y) || cheio(x, y + 1) || cheio(x, y - 1)) c = contorno;
      } else if (v === 3) {
        c = "#ffffff";
      } else if (v === 2) {
        c = ajustarCor(cor, 0.72);
      } else {
        c = !cheio(x, y - 1) ? ajustarCor(cor, 1.3) : (!cheio(x, y + 1) ? ajustarCor(cor, 0.82) : cor);
      }
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(off + x * px, off + y * px, px, px);
      if (v === 3) { // pupila
        ctx.fillStyle = "#111";
        ctx.fillRect(off + x * px + px / 2, off + y * px + px / 3, px / 2, (px * 2) / 3);
      }
    }
  }
}
