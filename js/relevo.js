// Beta 4.0 · Parte 7: RELEVO de verdade na primeira pessoa.
// Antes, montanhas, pedras e casas eram figuras chapadas que viravam sempre de frente para o jogador
// (por isso pareciam "seguir" o Yanjiro e pareciam um png colado). Agora elas são formas presas ao chão:
// - montanhas e pedras: o próprio chão sobe, com encosta, pico, camadas de rocha e luz de um lado só;
// - casas das vilas: caixas com paredes, porta, janelas, telhado de duas águas (ou laje no deserto) e chaminé;
// - baú e poço: caixinha e cilindro de pedra.
// Tudo é desenhado coluna por coluna da tela (técnica "voxel"), do mais perto para o mais longe,
// e cada pixel guarda a sua distância (zb) para os bichos e as árvores ficarem atrás ou na frente certinho.
// Também calcula as sombras fixas no chão (embaixo das árvores, em volta das casas e no pé das montanhas).

import { alturaSolo, DU } from "./mapa.js";

const S = 4; // a grade fina tem 4x4 pontos por tile
// Parte 11: dunas de verdade (o chão do Mar de Dunas sobe e desce). Altura máxima da duna, em tiles.
// A forma é a MESMA que pinta a luz das dunas no chão (alturaSolo do mapa.js), então luz e relevo combinam.
const DUNA_H = 0.62;
const hash = (x, y) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const hash3 = (x, y, z) => hash(x + Math.imul(z | 0, 912367), y - Math.imul(z | 0, 3571));
// ruído suave (para as montanhas terem picos e vales, e não um paredão reto)
const ruido = (x, y) => {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
};
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// casas: altura da parede e do telhado (em tiles; o Yanjiro tem ~1,15)
const PAREDE = 1.85, CUMEEIRA = 1.05; // Parte 10: casas mais altas (antes 1,3 + 0,8)
const CASA = { x0: 0.05, x1: 1.95, y0: 0.1, y1: 0.93 }; // a casa ocupa 2 tiles (h + j), um pouco recuada
const CENTRO_Y = (CASA.y0 + CASA.y1) / 2, MEIA_Y = (CASA.y1 - CASA.y0) / 2;
// onde fica cada parte no desenho 2D de cada casa (em pixels do desenho)
const ESTILOS = {
  casaNeve: { px: [3, 27], py: [14, 29], telhado: [3, 14, 1, 28], chamine: true },
  casaMusgo: { px: [4, 26], py: [15, 29], telhado: [2, 15, 2, 27] },
  casaAreia: { px: [3, 27], py: [9, 27], plano: true },
  // vilas novas (Beta 3.0 Parte 2): o mesmo molde da casaMusgo
  ...Object.fromEntries(["casaPalha", "casaTelha", "casaBrasa", "casaCachoeira", "casaTrovao", "casaCristal"].map((n) => [n, { px: [4, 26], py: [15, 29], telhado: [2, 15, 2, 27], liso: n === "casaPalha" || n === "casaTelha" }])),
};
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const CODIGO = { "^": 1, h: 2, j: 3, X: 4, W: 5, H: 8, R: 6, U: 6, i: 6, d: 7 };
// Parte 15: centro de cura de verdade (antes era o desenho "esticado"): paredes, telhado de duas águas,
// cruz vermelha nos quatro lados e porta de vidro acesa. As cores vêm do desenho de cada região.
const CURA = { x0: 0.1, x1: 0.9, y0: 0.18, y1: 0.86, parede: 1.25, cumeeira: 0.5 };
const CURA_MY = (CURA.y1 - CURA.y0) / 2, CURA_CY = (CURA.y0 + CURA.y1) / 2;
// construções "esticadas" para trás (o desenho 2D vira um bloco com fundo): centros de cura, menires,
// ruínas demoníacas e para-raios. f0/f1: de onde até onde vai o fundo no tile; kz: quanto cresce para cima
const BLOCO = { H: { f0: 0.12, f1: 0.88, kz: 1.75 }, R: { f0: 0.32, f1: 0.72, kz: 1.4 }, U: { f0: 0.3, f1: 0.74, kz: 1.4 }, i: { f0: 0.38, f1: 0.62, kz: 1.6 } };

export class Relevo {
  constructor(mapa) {
    this.mapa = mapa;
    const mm = mapa.m;
    this.L = mm.largura; this.A = mm.altura;
    this.cor = [0, 0, 0];
    this.montar();
  }

  // ---------- montagem (uma vez por mapa) ----------
  montar() {
    const { L, A } = this, mm = this.mapa.m, LS = L * S, AS = A * S;
    const tipo = (this.tipo = new Uint8Array(L * A));
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) tipo[y * L + x] = CODIGO[mm.linhas[y][x]] || 0;
    const montanha = (x, y) => x >= 0 && y >= 0 && x < L && y < A && tipo[y * L + x] === 1;

    // distância (na grade fina) de cada ponto da montanha até a borda dela
    const dist = new Float32Array(LS * AS);
    for (let sy = 0; sy < AS; sy++) for (let sx = 0; sx < LS; sx++) dist[sy * LS + sx] = montanha(sx >> 2, sy >> 2) ? 1e6 : 0;
    const R2 = Math.SQRT2;
    for (let sy = 1; sy < AS - 1; sy++) for (let sx = 1; sx < LS - 1; sx++) {
      const i = sy * LS + sx;
      if (!dist[i]) continue;
      dist[i] = Math.min(dist[i], dist[i - 1] + 1, dist[i - LS] + 1, dist[i - LS - 1] + R2, dist[i - LS + 1] + R2);
    }
    for (let sy = AS - 2; sy > 0; sy--) for (let sx = LS - 2; sx > 0; sx--) {
      const i = sy * LS + sx;
      if (!dist[i]) continue;
      dist[i] = Math.min(dist[i], dist[i + 1] + 1, dist[i + LS] + 1, dist[i + LS + 1] + R2, dist[i + LS - 1] + R2);
    }
    // altura: cordilheira média (1,4 a 2,6 tiles) e pedras soltas baixinhas (0,8 a 1,3)
    const alt = (this.alt = new Float32Array(LS * AS));
    const pico = (this.pico = new Uint8Array(LS * AS));
    const vizinhos = new Uint8Array(L * A);
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
      if (!montanha(x, y)) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && montanha(x + dx, y + dy)) n++;
      vizinhos[y * L + x] = n;
    }
    this.picoTile = new Float32Array(L * A);
    for (let sy = 0; sy < AS; sy++) for (let sx = 0; sx < LS; sx++) {
      const i = sy * LS + sx;
      if (!dist[i]) continue;
      const tx = sx >> 2, ty = sy >> 2, nv = vizinhos[ty * L + tx];
      const r = ruido(sx / (S * 2.2), sy / (S * 2.2)) * 0.75 + ruido(sx / (S * 0.9) + 50, sy / (S * 0.9)) * 0.25;
      const pk = nv >= 4 ? 1.4 + 1.2 * r : 0.8 + 0.35 * r + 0.12 * nv;
      let s = Math.min(1, Math.max(0, (dist[i] - 0.5) / S / 0.62));
      s = s * s * (3 - 2 * s);
      const h = pk * (0.1 + 0.9 * s) + (hash(sx, sy) - 0.5) * 0.08 * s;
      alt[i] = h;
      pico[i] = Math.min(255, pk * 80);
      const t = ty * L + tx;
      if (h > this.picoTile[t]) this.picoTile[t] = h;
    }
    // luz de cada ponto pela inclinação da encosta (o sol vem do noroeste, lá de cima)
    const luz = (this.luzM = new Uint8Array(LS * AS));
    const lx = -0.5, ly = -0.6, lz = 0.62;
    for (let sy = 1; sy < AS - 1; sy++) for (let sx = 1; sx < LS - 1; sx++) {
      const i = sy * LS + sx;
      if (!dist[i]) continue;
      const gx = (alt[i + 1] - alt[i - 1]) * (S / 2), gy = (alt[i + LS] - alt[i - LS]) * (S / 2);
      const n = Math.hypot(gx, gy, 1);
      const d = (-gx * lx - gy * ly + lz) / n;
      luz[i] = Math.max(30, Math.min(160, (0.42 + 0.72 * d) * 100));
    }
    this.LS = LS; this.AS = AS;
    // Parte 11: quanto cada tile é "duna de verdade" (some devagar perto da beira, para não virar degrau)
    const pd = (this.pesoDuna = new Float32Array(L * A));
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
      if (tipo[y * L + x] !== 7) continue;
      let n = 0, tot = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        tot++;
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < L && Y < A && tipo[Y * L + X] === 7) n++;
      }
      const f = Math.max(0, (n / tot - 0.45) / 0.55);
      pd[y * L + x] = f * f * (3 - 2 * f);
    }
    // altura das dunas numa grade fina (4x4 por tile), calculada uma vez: no desenho é só misturar 4 pontos
    const da = (this.dunaAlt = new Float32Array(LS * AS));
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
      let perto = false;
      for (let dy = -1; dy <= 1 && !perto; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < L && Y < A && pd[Y * L + X] > 0) { perto = true; break; } }
      if (!perto) continue;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
        const wx = x + (sx + 0.5) / S, wy = y + (sy + 0.5) / S;
        da[(y * S + sy) * LS + x * S + sx] = this.dunaLenta(wx, wy);
      }
    }
    this.montarSombras(dist);
    this.paletas = new Array(L * A);
    this.casas = new Map();
  }

  // sombras paradas no chão (0 = nada, 255 = bem escuro), na grade fina
  montarSombras(dist) {
    const { L, A, LS, AS } = this, mm = this.mapa.m;
    const s0 = new Float32Array(LS * AS);
    const disco = (cx, cy, r, forca) => { // cx, cy, r em tiles
      for (let sy = Math.floor((cy - r) * S); sy <= Math.ceil((cy + r) * S); sy++) {
        for (let sx = Math.floor((cx - r) * S); sx <= Math.ceil((cx + r) * S); sx++) {
          if (sx < 0 || sy < 0 || sx >= LS || sy >= AS) continue;
          const d = Math.hypot((sx + 0.5) / S - cx, (sy + 0.5) / S - cy) / r;
          if (d < 1) s0[sy * LS + sx] = Math.max(s0[sy * LS + sx], forca * Math.min(1, (1 - d) * 2.2));
        }
      }
    };
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
      const c = mm.linhas[y][x];
      if (c === "T" || c === "A") disco(x + 0.5, y + 0.62, 0.62, 0.5);
      else if (c === "B") disco(x + 0.5, y + 0.55, 0.75, 0.55);
      else if (c === "h") { disco(x + 0.6, y + 0.55, 0.9, 0.42); disco(x + 1.4, y + 0.55, 0.9, 0.42); }
      else if ("XWRUcSi".includes(c)) disco(x + 0.5, y + 0.6, 0.45, 0.4);
      else if (c === "H") disco(x + 0.5, y + 0.55, 0.7, 0.4);
    }
    // pé das montanhas: um pouco escurecido em volta
    for (let sy = 1; sy < AS - 1; sy++) for (let sx = 1; sx < LS - 1; sx++) {
      const i = sy * LS + sx;
      if (dist[i]) continue;
      let perto = 9; // distância até a rocha: a sombra some redondinha, sem formar um quadrado
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const q = a * a + b * b;
        if (q < perto && dist[i + a + b * LS]) perto = q;
      }
      if (perto < 7) s0[i] = Math.max(s0[i], 0.34 * (1 - Math.sqrt(perto) / 2.7));
    }
    // borra um pouquinho para a borda ficar macia
    const sombra = (this.sombra = new Uint8Array(LS * AS));
    for (let sy = 1; sy < AS - 1; sy++) for (let sx = 1; sx < LS - 1; sx++) {
      const i = sy * LS + sx;
      const v = (s0[i] * 4 + s0[i - 1] + s0[i + 1] + s0[i - LS] + s0[i + LS]) / 8;
      sombra[i] = Math.min(200, v * 255);
    }
  }
  // quanto escurecer o chão no pixel de arte X, Y (16 por tile) — 0 a 1
  sombraEm(X, Y) {
    const sx = X >> 2, sy = Y >> 2;
    if (sx < 0 || sy < 0 || sx >= this.LS || sy >= this.AS) return 0;
    return this.sombra[sy * this.LS + sx];
  }

  // ---------- alturas ----------
  altMontanha(wx, wy) {
    const LS = this.LS, u = wx * S - 0.5, v = wy * S - 0.5, x0 = Math.floor(u), y0 = Math.floor(v);
    if (x0 < 0 || y0 < 0 || x0 >= LS - 1 || y0 >= this.AS - 1) return 0;
    const fx = u - x0, fy = v - y0, i = y0 * LS + x0, a = this.alt;
    return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + LS] * (1 - fx) + a[i + LS + 1] * fx) * fy;
  }
  // Parte 11: altura da duna num ponto (tiles), misturando os 4 pontos da grade fina
  duna(wx, wy) {
    const LS = this.LS, u = wx * S - 0.5, v = wy * S - 0.5, x0 = Math.floor(u), y0 = Math.floor(v);
    if (x0 < 0 || y0 < 0 || x0 >= LS - 1 || y0 >= this.AS - 1) return 0;
    const fx = u - x0, fy = v - y0, i = y0 * LS + x0, a = this.dunaAlt;
    return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + LS] * (1 - fx) + a[i + LS + 1] * fx) * fy;
  }
  dunaLenta(wx, wy) {
    const L = this.L, u = wx - 0.5, v = wy - 0.5, x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, pd = this.pesoDuna;
    const at = (x, y) => (x < 0 || y < 0 || x >= L || y >= this.A ? 0 : pd[y * L + x]);
    const p = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    if (p <= 0.001) return 0;
    const a = (alturaSolo(DU, wx * 16, wy * 16) + 6.8) / 13.6; // 0..1
    return Math.max(0, p * DUNA_H * a);
  }
  // altura do chão onde se pisa (só as dunas sobem; o resto é plano)
  chao(wx, wy) {
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (tx < 0 || ty < 0 || tx >= this.L || ty >= this.A) return 0;
    const L = this.L;
    // perto de uma duna também (a beira dela passa um pouquinho do tile)
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = tx + dx, Y = ty + dy;
      if (X >= 0 && Y >= 0 && X < L && Y < this.A && this.pesoDuna[Y * L + X] > 0) return this.duna(wx, wy);
    }
    return 0;
  }
  // altura do relevo num ponto (tiles); 0 = chão
  alturaEm(wx, wy) {
    const tx = Math.floor(wx), ty = Math.floor(wy);
    if (tx < 0 || ty < 0 || tx >= this.L || ty >= this.A) return 0;
    const c = this.tipo[ty * this.L + tx];
    if (!c) return 0;
    return this.altura(c, tx, ty, wx, wy);
  }
  altura(c, tx, ty, wx, wy) {
    if (c === 1) return this.altMontanha(wx, wy);
    if (c === 7) return this.duna(wx, wy);
    const lx = wx - tx, ly = wy - ty;
    if (c === 2 || c === 3) {
      const hx = c === 2 ? lx : lx + 1;
      if (hx < CASA.x0 || hx > CASA.x1 || ly < CASA.y0 || ly > CASA.y1) return 0;
      const casa = this.casa(c === 2 ? tx : tx - 1, ty);
      if (casa.estilo.chamine && hx > 1.32 && hx < 1.58 && ly > 0.3 && ly < 0.52) return PAREDE + CUMEEIRA + 0.32;
      if (casa.estilo.plano) { // laje com mureta
        const borda = Math.min(hx - CASA.x0, CASA.x1 - hx, ly - CASA.y0, CASA.y1 - ly);
        return borda < 0.07 ? PAREDE + 0.16 : PAREDE;
      }
      return PAREDE + CUMEEIRA * (1 - Math.abs(ly - CENTRO_Y) / MEIA_Y);
    }
    if (c === 4) return lx > 0.2 && lx < 0.8 && ly > 0.36 && ly < 0.72 ? 0.42 : 0; // baú
    if (c === 8) {
      if (lx < CURA.x0 || lx > CURA.x1 || ly < CURA.y0 || ly > CURA.y1) return 0;
      return CURA.parede + CURA.cumeeira * (1 - Math.abs(ly - CURA_CY) / CURA_MY);
    }
    if (c === 6) {
      const b = this.bloco(tx, ty);
      if (!b || lx < b.x0 || lx > b.x1 || ly < b.f0 || ly > b.f1) return 0;
      const u = Math.min(b.w - 1, ((lx - b.x0) / b.fw) * b.w) | 0;
      return b.alt[u];
    }
    if (c === 5) { // poço: mureta redonda e dois postes
      const dx = lx - 0.5, dy = ly - 0.56, r = Math.hypot(dx, dy);
      if (Math.abs(dy) < 0.055 && Math.abs(Math.abs(dx) - 0.37) < 0.055) return 1.2;
      return r < 0.4 ? (r > 0.29 ? 0.55 : 0.32) : 0;
    }
    return 0;
  }

  // ---------- cores ----------
  // casa: qual dos três desenhos (neve, musgo, areia) o mapa usa ali, e os pixels dele
  casa(x, y) {
    const chave = y * this.L + x;
    let c = this.casas.get(chave);
    if (c) return c;
    const s = this.desenhoDe("h", x, y) || this.mapa.sprites.casaMusgo;
    const nome = Object.keys(ESTILOS).find((k) => this.mapa.sprites[k] === s) || "casaMusgo";
    c = { estilo: ESTILOS[nome], tex: this.pixels(s), nome };
    this.casas.set(chave, c);
    return c;
  }
  // o desenho 2D de uma construção (do jeito que o mapa desenha), com a altura de cada coluna
  bloco(x, y) {
    this.blocos ??= new Map();
    const chave = y * this.L + x;
    if (this.blocos.has(chave)) return this.blocos.get(chave);
    const ch = this.mapa.m.linhas[y][x], cfg = BLOCO[ch];
    const m = this.mapa, antes = m.ctx;
    let achou = null;
    m.ctx = { antigo: true, drawImage: (s, dx, dy) => { achou ??= { s, dy }; }, fillRect() {}, fillStyle: "", globalAlpha: 1, save() {}, restore() {} };
    try { m.desenharObjeto(ch, x, y); } catch {} finally { m.ctx = antes; }
    let b = null;
    if (achou && cfg) {
      const tex = this.pixels(achou.s), { w, h, d } = tex, vt = new Int16Array(w);
      let fundo = 0;
      for (let u = 0; u < w; u++) {
        vt[u] = h;
        for (let v = 0; v < h; v++) if (d[(v * w + u) * 4 + 3] > 60) { if (vt[u] === h) vt[u] = v; if (v > fundo) fundo = v; }
      }
      // largo demais para um tile: encolhe tudo junto (largura e altura), para não invadir o vizinho
      const fw = Math.min(0.94, w / 16), esc = fw / (w / 16), kz = cfg.kz * esc;
      const alt = new Float32Array(w);
      for (let u = 0; u < w; u++) alt[u] = vt[u] >= h ? 0 : ((fundo + 1 - vt[u]) / 16) * kz;
      b = { tex, w, h, vt, fundo, alt, fw, x0: 0.5 - fw / 2, x1: 0.5 + fw / 2, f0: cfg.f0, f1: cfg.f1, kz };
    }
    this.blocos.set(chave, b);
    return b;
  }
  // pergunta ao próprio mapa qual desenho ele usaria nesse tile (sem desenhar nada)
  desenhoDe(ch, x, y) {
    const m = this.mapa, antes = m.ctx;
    let achou = null;
    m.ctx = { antigo: true, drawImage: (s) => { achou ??= s; }, fillRect() {}, fillStyle: "", globalAlpha: 1, save() {}, restore() {} };
    try { m.desenharObjeto(ch, x, y); } catch {} finally { m.ctx = antes; }
    return achou;
  }
  pixels(img) {
    this.cachePix ??= new WeakMap();
    let p = this.cachePix.get(img);
    if (p) return p;
    let d;
    if (img instanceof HTMLCanvasElement) d = img.getContext("2d").getImageData(0, 0, img.width, img.height).data;
    else { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0); d = g.getImageData(0, 0, c.width, c.height).data; }
    p = { d, w: img.width, h: img.height };
    this.cachePix.set(img, p);
    return p;
  }
  // de cima para baixo, a cor "do lado iluminado" de cada linha do desenho da montanha (neve no topo, rocha, grama no pé...)
  paleta(tx, ty) {
    const t = ty * this.L + tx;
    if (this.paletas[t]) return this.paletas[t];
    const spr = this.mapa.montanha(tx, ty);
    this.cachePal ??= new WeakMap();
    let pal = this.cachePal.get(spr);
    if (!pal) {
      const { d, w, h } = this.pixels(spr), linhas = [];
      for (let y = 0; y < h; y++) {
        const cs = [];
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          if (d[o + 3] > 100 && d[o] + d[o + 1] + d[o + 2] > 80) cs.push([d[o], d[o + 1], d[o + 2]]);
        }
        if (cs.length) linhas.push(cs[Math.floor(cs.length * 0.35)]);
      }
      if (!linhas.length) linhas.push([120, 120, 120]);
      pal = [];
      for (let i = 0; i < 24; i++) pal.push(linhas[Math.min(linhas.length - 1, Math.floor((i / 24) * linhas.length))]);
      this.cachePal.set(spr, pal);
    }
    return (this.paletas[t] = pal);
  }
  texel(tex, x, y) { // cor do desenho no pixel (x, y), ou null se for transparente
    x = Math.max(0, Math.min(tex.w - 1, x | 0)); y = Math.max(0, Math.min(tex.h - 1, y | 0));
    const o = (y * tex.w + x) * 4;
    return tex.d[o + 3] < 60 ? null : o;
  }
  // cor (em this.cor) do relevo no ponto (wx, wy) e na altura z. Devolve true se brilha no escuro (janela acesa)
  colorir(c, tx, ty, wx, wy, z, t) {
    const cor = this.cor;
    const lx = wx - tx, ly = wy - ty;
    if (c === 1) {
      const LS = this.LS, i = Math.floor(wy * S) * LS + Math.floor(wx * S);
      const pal = this.paleta(tx, ty), pk = this.pico[i] / 80 || 1;
      // grão da rocha preso ao lugar (pixel de 1/20 de tile) e um pouco de mistura entre as faixas de cor
      const gx = Math.floor(wx * 20), gy = Math.floor(wy * 20), gz = Math.floor(z * 20), hh = hash3(gx, gy, gz);
      const v = Math.max(0, Math.min(23, ((1 - z / pk) * 24 + (hh - 0.5) * 2.2) | 0));
      const base = pal[v];
      // luz da encosta misturada entre os pontos vizinhos (sem degraus quadrados)
      const u = wx * S - 0.5, w = wy * S - 0.5, x0 = Math.floor(u), y0 = Math.floor(w), fx = u - x0, fy = w - y0, j = y0 * LS + x0, lm = this.luzM;
      const luzP = (lm[j] * (1 - fx) + lm[j + 1] * fx) * (1 - fy) + (lm[j + LS] * (1 - fx) + lm[j + LS + 1] * fx) * fy;
      const camada = 1 + 0.07 * Math.sin(z * 17 + hash(tx, ty) * 6);
      const k = Math.max(0.35, luzP / 100) * (0.9 + 0.2 * hh) * camada;
      cor[0] = base[0] * k; cor[1] = base[1] * k; cor[2] = base[2] * k;
      return false;
    }
    if (c === 7) { // duna: a cor é a do próprio chão pintado naquele ponto (com a luz das ondas)
      const k = this.corChao ? this.corChao((wx * 16) | 0, (wy * 16) | 0) : 0;
      if (k) { cor[0] = k & 255; cor[1] = (k >> 8) & 255; cor[2] = (k >> 16) & 255; }
      else { cor[0] = 226; cor[1] = 196; cor[2] = 128; }
      return false;
    }
    if (c === 2 || c === 3) return this.corCasa(c === 2 ? tx : tx - 1, ty, c === 2 ? lx : lx + 1, ly, z, t);
    if (c === 4) { // baú: o desenho dele nas quatro faces
      const tex = this.pixels(this.mapa.sprites.bau);
      const fx = Math.min(lx - 0.2, 0.8 - lx), fy = Math.min(ly - 0.36, 0.72 - ly);
      const u = fy < fx ? (lx - 0.2) / 0.6 : (ly - 0.36) / 0.36;
      const o = this.texel(tex, u * tex.w, (1 - z / 0.42) * (tex.h - 1)) ?? this.texel(tex, 7, 1);
      const k = fy < fx ? (ly > 0.54 ? 1 : 0.7) : lx < 0.5 ? 1.05 : 0.8;
      cor[0] = tex.d[o] * k; cor[1] = tex.d[o + 1] * k; cor[2] = tex.d[o + 2] * k;
      // a fresta da tampa brilha
      if (Math.abs(z - 0.25) < 0.025) { const a = 0.6 + 0.4 * Math.sin(t * 2.5 + tx); cor[0] = 255 * a; cor[1] = 200 * a; cor[2] = 80 * a; return true; }
      return false;
    }
    if (c === 5) {
      const dx = lx - 0.5, dy = ly - 0.56, r = Math.hypot(dx, dy);
      if (z > 0.56 || (Math.abs(dy) < 0.055 && Math.abs(Math.abs(dx) - 0.37) < 0.055 && z > 0.5)) { // postes de madeira
        const k = dx < 0 ? 1 : 0.8;
        cor[0] = 90 * k; cor[1] = 52 * k; cor[2] = 24 * k; return false;
      }
      if (r < 0.29) { cor[0] = 26; cor[1] = 42; cor[2] = 74; return false; } // água lá dentro
      this.pocos ??= new Map();
      let tex = this.pocos.get(ty * this.L + tx);
      if (!tex) { tex = this.pixels(this.desenhoDe("W", tx, ty) || this.mapa.sprites.poco); this.pocos.set(ty * this.L + tx, tex); }
      const ang = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
      const o = this.texel(tex, 2 + ((ang * 3) % 1) * 11, 19 - (z / 0.55) * 7) ?? this.texel(tex, 6, 15);
      const k = 0.75 + 0.35 * Math.max(0, -(dx + dy) / (r || 1)) ;
      cor[0] = tex.d[o] * k; cor[1] = tex.d[o + 1] * k; cor[2] = tex.d[o + 2] * k;
      return false;
    }
    if (c === 8) return this.corCura(tx, ty, lx, ly, z, t);
    if (c === 6) {
      const b = this.bloco(tx, ty), tex = b.tex;
      const dF = b.f1 - ly, dT = ly - b.f0, dE = lx - b.x0, dD = b.x1 - lx, perto = Math.min(dF, dT, dE, dD);
      let u = Math.max(0, Math.min(b.w - 1, ((lx - b.x0) / b.fw) * b.w | 0));
      // nas laterais, pega a cor um pouco para dentro (a beirada do desenho é o contorno preto)
      if (perto === dE || perto === dD || perto === dT) {
        const passo = u < b.w / 2 ? 1 : -1;
        for (let i = 0; i < 3; i++) {
          const o = this.texel(tex, u, Math.max(b.vt[u], Math.round(b.fundo - (z / b.kz) * 16)));
          if (o != null && tex.d[o] + tex.d[o + 1] + tex.d[o + 2] > 90) break;
          u += passo;
        }
      }
      const linha = Math.max(b.vt[u], Math.round(b.fundo - (z / b.kz) * 16));
      let o = this.texel(tex, u, linha) ?? this.texel(tex, u, b.vt[u]) ?? 0;
      if (perto !== dF && tex.d[o] + tex.d[o + 1] + tex.d[o + 2] < 90) o = this.texel(tex, u, linha + 1) ?? o; // e o contorno de cima
      const k = perto === dF ? 1 : perto === dT ? 0.68 : perto === dE ? 1.06 : 0.8;
      const r = tex.d[o], g = tex.d[o + 1], bl = tex.d[o + 2];
      if (r > 200 && g > 150 && bl < 150 && perto === dF) { cor[0] = r; cor[1] = g; cor[2] = bl; return true; } // luz acesa
      cor[0] = r * k; cor[1] = g * k; cor[2] = bl * k;
      return false;
    }
    cor[0] = cor[1] = cor[2] = 128;
    return false;
  }
  // as duas cores principais do desenho do centro de cura (telhado em cima, parede no meio)
  coresCura(x, y) {
    this.curas ??= new Map();
    const chave = y * this.L + x;
    if (this.curas.has(chave)) return this.curas.get(chave);
    const s = this.desenhoDe("H", x, y);
    let r = { telhado: [200, 52, 52], parede: [236, 228, 214] };
    if (s) {
      const { d, w, h } = this.pixels(s);
      const maisComum = (y0, y1) => {
        const conta = new Map();
        for (let yy = Math.floor(h * y0); yy < h * y1; yy++) for (let xx = 0; xx < w; xx++) {
          const o = (yy * w + xx) * 4;
          if (d[o + 3] < 100 || d[o] + d[o + 1] + d[o + 2] < 120) continue;
          const k = ((d[o] >> 4) << 8) | ((d[o + 1] >> 4) << 4) | (d[o + 2] >> 4);
          conta.set(k, (conta.get(k) || 0) + 1);
        }
        let melhor = null, n = 0;
        for (const [k, v] of conta) if (v > n) { n = v; melhor = k; }
        return melhor == null ? null : [((melhor >> 8) & 15) * 16 + 8, ((melhor >> 4) & 15) * 16 + 8, (melhor & 15) * 16 + 8];
      };
      r = { telhado: maisComum(0, 0.35) || r.telhado, parede: maisComum(0.45, 0.85) || r.parede };
    }
    this.curas.set(chave, r);
    return r;
  }
  corCura(x, y, lx, ly, z, t) {
    const cor = this.cor, { telhado, parede } = this.coresCura(x, y);
    const dO = lx - CURA.x0, dL = CURA.x1 - lx, dN = ly - CURA.y0, dS = CURA.y1 - ly, perto = Math.min(dO, dL, dN, dS);
    const lado = perto === dO || perto === dL;
    const naParede = z <= CURA.parede + 0.005 || (lado && perto < 0.05);
    if (naParede) {
      const k = perto === dS ? 1 : perto === dN ? 0.68 : perto === dO ? 1.08 : 0.8;
      // posição ao longo da parede (0..1) e altura
      const u = lado ? (ly - CURA.y0) / (CURA.y1 - CURA.y0) : (lx - CURA.x0) / (CURA.x1 - CURA.x0);
      let c = parede;
      const g = 0.93 + 0.1 * hash(Math.floor(u * 24), Math.floor(z * 24));
      if (z < 0.12) c = mix3(parede, [70, 60, 56], 0.45);                                     // rodapé
      else if (Math.abs(z - CURA.parede + 0.04) < 0.04) c = mix3(telhado, [255, 255, 255], 0.1); // faixa embaixo do telhado
      // cruz vermelha num círculo branco, no alto de cada parede
      const cx = u - 0.5, cz = z - (perto === dS ? 1.0 : 0.82), larg = lado ? 0.68 : 0.8;
      const qx = cx * larg / 0.8;
      if (Math.hypot(qx, cz) < 0.16 && !(perto === dS && z < 0.86)) {
        const cruz = (Math.abs(qx) < 0.035 && Math.abs(cz) < 0.11) || (Math.abs(cz) < 0.035 && Math.abs(qx) < 0.11);
        if (cruz) { cor[0] = 230; cor[1] = 30; cor[2] = 40; return true; } // acesa, aparece de noite também
        c = [248, 248, 244];
      } else if (perto === dS && Math.abs(cx) < 0.13 && z < 0.82) { // porta de vidro com moldura
        if (Math.abs(cx) > 0.11 || z > 0.79 || Math.abs(cx) < 0.008) c = [70, 74, 86];
        else { const a = 0.75 + 0.15 * Math.sin(t * 1.5 + x); cor[0] = 150 * a; cor[1] = 230 * a; cor[2] = 255 * a; return true; }
      } else if (z > 0.4 && z < 0.72 && (lado ? Math.abs(cx) < 0.12 : Math.abs(Math.abs(cx) - 0.3) < 0.08)) { // janelas
        if (z < 0.43 || z > 0.69) c = [240, 240, 236];
        else { cor[0] = 255; cor[1] = 214; cor[2] = 120; return true; }
      }
      cor[0] = c[0] * k * g; cor[1] = c[1] * k * g; cor[2] = c[2] * k * g;
      return false;
    }
    // telhado de duas águas com fileiras de telhas
    const fila = Math.floor((Math.abs(ly - CURA_CY) / CURA_MY) * 7);
    const k = (ly > CURA_CY ? 1.05 : 0.72) * (fila % 2 ? 0.9 : 1) * (0.92 + 0.12 * hash(Math.floor(lx * 18), fila));
    cor[0] = telhado[0] * k; cor[1] = telhado[1] * k; cor[2] = telhado[2] * k;
    return false;
  }
  corCasa(x, y, hx, ly, z, t) {
    const casa = this.casa(x, y), e = casa.estilo, tex = casa.tex, cor = this.cor;
    const [px0, px1] = e.px, [py0, py1] = e.py, largP = px1 - px0, altP = py1 - py0;
    // chaminé
    if (e.chamine && hx > 1.32 && hx < 1.58 && ly > 0.3 && ly < 0.52 && z > PAREDE + 0.2) {
      const k = (0.85 + 0.2 * hash(Math.floor(z * 12), Math.floor(hx * 12))) * (hx < 1.45 ? 1.1 : 0.85);
      if (z > PAREDE + CUMEEIRA + 0.24) { cor[0] = cor[1] = cor[2] = 235; return false; } // neve em cima
      cor[0] = 110 * k; cor[1] = 110 * k; cor[2] = 114 * k; return false;
    }
    const dO = hx - CASA.x0, dL = CASA.x1 - hx, dN = ly - CASA.y0, dS = CASA.y1 - ly;
    const perto = Math.min(dO, dL, dN, dS);
    const lado = dO === perto || dL === perto; // parede de leste ou oeste (onde fica a ponta do telhado)
    const naParede = z <= PAREDE + 0.005 || (lado && perto < 0.05 && !e.plano) || (e.plano && perto < 0.075);
    if (naParede && e.plano) return this.adobe(x, y, hx, ly, z, t, dO, dL, dN, dS, perto);
    if (naParede) {
      // a frente (sul) usa o desenho inteiro, com a porta; os outros lados usam o pedaço da janela
      let u;
      if (dS === perto) u = px0 + ((hx - CASA.x0) / (CASA.x1 - CASA.x0)) * largP;
      else if (dN === perto) u = px0 + (((CASA.x1 - hx) * 1.05) % 1) * largP * 0.36;
      else u = px0 + ((dO === perto ? CASA.y1 - ly : ly - CASA.y0) / (CASA.y1 - CASA.y0)) * largP * 0.36;
      let zz = z;
      if (zz > PAREDE) zz = ((zz - PAREDE) % (PAREDE * 0.6)) + PAREDE * 0.2; // a ponta do telhado continua a parede
      const v = e.liso && z > PAREDE ? 25 + (Math.floor((z - PAREDE) * 7) % 3) : py1 - 1 - (zz / PAREDE) * (altP - 1); // liso: só tábuas na ponta (sem repetir janela e flores)
      const o = this.texel(tex, u, v) ?? this.texel(tex, px0 + 1, py1 - 3);
      const k = dS === perto ? 1 : dN === perto ? 0.68 : dO === perto ? 1.08 : 0.8;
      const r = tex.d[o], g = tex.d[o + 1], b = tex.d[o + 2];
      const acesa = r > 200 && g > 150 && b < 150; // janela acesa
      if (acesa) { const a = 0.9 + 0.1 * Math.sin(t * 3 + x); cor[0] = r * a; cor[1] = g * a; cor[2] = b * a; return true; }
      cor[0] = r * k; cor[1] = g * k; cor[2] = b * k;
      return false;
    }
    if (e.plano) { // laje do deserto
      const v = 0.92 + 0.12 * hash(Math.floor(hx * 10), Math.floor(ly * 10));
      cor[0] = 216 * v; cor[1] = 176 * v; cor[2] = 122 * v; return false;
    }
    // telhado: pega a cor do telhado do desenho (o triângulo de cima), da cumeeira até a beirada
    const [ty0, ty1, tx0, tx1] = e.telhado;
    const s = Math.min(1, Math.abs(ly - CENTRO_Y) / MEIA_Y);
    const v = ty0 + 1 + s * (ty1 - ty0 - 1);
    const meia = ((v - ty0) / (ty1 - ty0)) * ((tx1 - tx0) / 2);
    const u = (tx0 + tx1) / 2 + ((hx - CASA.x0) / (CASA.x1 - CASA.x0) - 0.5) * 2 * meia * 0.92;
    const o = this.texel(tex, u, v) ?? this.texel(tex, (tx0 + tx1) / 2, ty1 - 2);
    const k = (ly > CENTRO_Y ? 1.04 : 0.74) * (0.94 + 0.12 * hash(Math.floor(hx * 16), Math.floor(ly * 16)));
    cor[0] = tex.d[o] * k; cor[1] = tex.d[o + 1] * k; cor[2] = tex.d[o + 2] * k;
    return false;
  }

  // Parte 15: parede de adobe das casas do deserto: tijolos de barro, rodapé de terra, porta de madeira em arco,
  // toldo listrado em cima da porta e janelinhas acesas
  adobe(x, y, hx, ly, z, t, dO, dL, dN, dS, perto) {
    const cor = this.cor, frente = perto === dS, lado = perto === dO || perto === dL;
    const u = lado ? (ly - CASA.y0) / (CASA.y1 - CASA.y0) : (hx - CASA.x0) / (CASA.x1 - CASA.x0);
    const k = frente ? 1 : perto === dN ? 0.68 : perto === dO ? 1.08 : 0.8;
    const larg = lado ? CASA.y1 - CASA.y0 : CASA.x1 - CASA.x0; // em tiles, para os tijolos terem o mesmo tamanho
    const cx = u - 0.5;
    let c;
    if (frente && Math.abs(cx) < 0.12 && z < 0.95 + 0.12 * Math.sqrt(Math.max(0, 1 - (cx / 0.12) ** 2))) { // porta em arco
      const tab = Math.floor((cx + 0.12) * larg * 28);
      c = Math.abs(cx) > 0.105 ? [92, 60, 34] : tab % 2 ? [104, 64, 34] : [120, 76, 40];
    } else if (frente && z > 1.12 && z < 1.26 && Math.abs(cx) < 0.2) { // toldo listrado
      const lista = Math.floor((cx + 0.2) * larg * 22) % 2;
      c = lista ? [196, 48, 40] : [238, 226, 200];
      if (z < 1.15) c = c.map((v) => v * 0.7);
    } else if (z > 1.3 && z < 1.58 && (frente ? Math.abs(Math.abs(cx) - 0.32) < 0.07 : Math.abs(cx) < 0.08)) { // janela
      if (z < 1.33 || z > 1.55) c = [140, 96, 56];
      else { const a = 0.85 + 0.15 * Math.sin(t * 2 + x + y); cor[0] = 250 * a; cor[1] = 190 * a; cor[2] = 90 * a; return true; }
    } else {
      // tijolos de barro (fileiras desencontradas), com reboco gasto e manchas
      const fz = z * 9, fil = Math.floor(fz), fu = u * larg * 6 + (fil % 2) * 0.5, tij = Math.floor(fu);
      const junta = fz - fil < 0.1 || fu - tij < 0.06;
      const reboco = hash(Math.floor(u * larg * 3), Math.floor(z * 3)) < 0.55;
      const g = 0.9 + 0.16 * hash(tij, fil);
      c = reboco ? [222 * g, 184 * g, 132 * g] : junta ? [168, 126, 82] : [204 * g, 150 * g, 98 * g];
      if (z < 0.16) c = c.map((v) => v * (0.72 + z * 1.6)); // terra subindo no pé da parede
      if (z > PAREDE) c = c.map((v) => v * 1.08);              // mureta da laje
    }
    cor[0] = c[0] * k; cor[1] = c[1] * k; cor[2] = c[2] * k;
    return false;
  }

  // ---------- desenho ----------
  // v: { px, zb, W, H, hor, F, x, y, ang, plano, olho, longe, neblina0, noite, neb, t }
  // Para cada coluna da tela, anda do Yanjiro para longe; quando acha relevo, pinta da altura dele
  // até onde o relevo mais perto já pintou. Devolve, por coluna, a linha mais alta já pintada (topo).
  desenhar(v) {
    const { px, zb, W, H, hor, F, olho, longe, neblina0, noite, neb, t } = v;
    const L = this.L, A = this.A, tipo = this.tipo, cor = this.cor;
    const topo = (this.topo && this.topo.length === W) ? this.topo : (this.topo = new Int16Array(W));
    const dx = Math.cos(v.ang), dy = Math.sin(v.ang), plx = -dy * v.plano, ply = dx * v.plano;
    const pe = Math.floor(v.y) * L + Math.floor(v.x); // o tile onde ele pisa (a porta do centro de cura) não aparece
    for (let x = 0; x < W; x++) {
      const k = (2 * (x + 0.5)) / W - 1;
      let rx = dx + plx * k, ry = dy + ply * k;
      // andamos pela distância "reta para a frente" (prof): o passo no mundo é (rx, ry) * prof
      let yt = H, prof = 0.16;
      while (prof < longe) {
        const wx = v.x + rx * prof, wy = v.y + ry * prof;
        const tx = Math.floor(wx), ty = Math.floor(wy);
        const passo = 0.01 + prof * 0.011;
        if (tx >= 0 && ty >= 0 && tx < L && ty < A) {
          const c = tipo[ty * L + tx];
          if (c && !((c === 6 || c === 8) && ty * L + tx === pe)) {
            const h = this.altura(c, tx, ty, wx, wy);
            if (h > 0) {
              const esc = F / prof;
              const y0 = Math.max(0, Math.ceil(hor + (olho - h) * esc));
              const y1 = Math.min(yt, Math.ceil(hor + olho * esc));
              if (y0 < y1) {
                let n = (prof - neblina0) / (longe - neblina0);
                n = n < 0 ? 0 : n > 1 ? 1 : n * n * (3 - 2 * n);
                n *= 0.55; // o relevo aparece mais através da neblina do que o chão
                const n1 = 1 - n, nr = neb[0] * n, ng = neb[1] * n, nb = neb[2] * n;
                const escuro = noite * 0.64 * Math.min(1, 0.3 + prof / 4.5);
                const lr = 1 - escuro * 1.05, lg = 1 - escuro, lb = 1 - escuro * 0.8;
                if (c === 7 && prof < 5) { // Parte 15: duna de perto: cada pixel pega o ponto do chão que ele mostra (sem listras)
                  for (let y = y0, o = y0 * W + x; y < y1; y++, o += W) {
                    let d = (F * (olho - h)) / (y + 0.5 - hor);
                    d = d > 0 ? Math.min(prof + passo * 6, Math.max(prof - passo, d)) : prof;
                    const ax = v.x + rx * d, ay = v.y + ry * d;
                    this.colorir(7, tx, ty, ax, ay, 0, t);
                    const fino = 0.94 + 0.1 * hash(Math.floor(ax * 64), Math.floor(ay * 64)); // grãozinho de areia
                    const r = ((cor[0] * lr * fino > 255 ? 255 : cor[0] * lr * fino) * n1 + nr) | 0, g = ((cor[1] * lg * fino > 255 ? 255 : cor[1] * lg * fino) * n1 + ng) | 0, b = ((cor[2] * lb * fino > 255 ? 255 : cor[2] * lb * fino) * n1 + nb) | 0;
                    px[o] = (255 << 24) | (b << 16) | (g << 8) | r; zb[o] = prof;
                  }
                  yt = y0;
                  if (yt <= 0) break;
                  prof += passo;
                  continue;
                }
                if (c === 7) { // duna: uma cor só para a faixa toda (é o chão daquele ponto)
                  this.colorir(c, tx, ty, wx, wy, 0, t);
                  const r = ((cor[0] * lr > 255 ? 255 : cor[0] * lr) * n1 + nr) | 0, g = ((cor[1] * lg > 255 ? 255 : cor[1] * lg) * n1 + ng) | 0, b = ((cor[2] * lb > 255 ? 255 : cor[2] * lb) * n1 + nb) | 0;
                  const k = (255 << 24) | (b << 16) | (g << 8) | r;
                  for (let y = y0, o = y0 * W + x; y < y1; y++, o += W) { px[o] = k; zb[o] = prof; }
                  yt = y0;
                  if (yt <= 0) break;
                  prof += passo;
                  continue;
                }
                for (let y = y0; y < y1; y++) {
                  const z = olho - (y + 0.5 - hor) / esc;
                  const brilha = this.colorir(c, tx, ty, wx, wy, z < 0 ? 0 : z, t);
                  let r = cor[0], g = cor[1], b = cor[2];
                  if (!brilha) { r *= lr; g *= lg; b *= lb; }
                  r = (r > 255 ? 255 : r) * n1 + nr; g = (g > 255 ? 255 : g) * n1 + ng; b = (b > 255 ? 255 : b) * n1 + nb;
                  const o = y * W + x;
                  px[o] = (255 << 24) | (b << 16) | (g << 8) | r;
                  zb[o] = prof;
                }
                yt = y0;
                if (yt <= 0) break;
              }
            }
          }
        }
        prof += passo;
      }
      topo[x] = yt;
    }
    return topo;
  }
}
