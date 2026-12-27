// Sprites das criaturas em pixel art, desenhados por código (sem imagens).
// Cada espécie tem um "molde" feito à mão com formas (elipses, tubos, polígonos, chamas,
// folhas...) num quadro de 32×32 unidades, de perfil olhando para a ESQUERDA. O pintor
// rasteriza essas formas no tamanho pedido (42 px na batalha, 22 px no mapa), com
// sombreamento de 5 tons (luz vindo do alto à esquerda), contorno e linhas internas.
// Quadro 0/1 = animação (chamas, faíscas, bolhas, respiração).

import { acabamento, LUM, PELE, EXTRAS } from "./acabamento.js";

// ---------- cores ----------
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const esc = (c, f) => c.map((v) => Math.round(v * f));
const clr = (c, f) => c.map((v) => Math.round(v + (255 - v) * f));
const hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("");
export const misturar = (a, b, t) => hex(mix(rgb(a), rgb(b), t));

export function ajustarCor(h, f) {
  const c = f > 1 ? clr(rgb(h), f - 1) : esc(rgb(h), f);
  return `rgb(${c.join(",")})`;
}

function rampa(h, tipo) {
  const c = rgb(h);
  if (tipo === "luz") return [mix(c, [150, 30, 10], 0.5), mix(c, [190, 60, 20], 0.25), c, mix(c, [255, 245, 190], 0.4), mix(c, [255, 255, 240], 0.7)];
  if (tipo === "plano") return [c, c, c, c, c];
  return [
    mix(esc(c, 0.42), [40, 22, 72], 0.3),
    mix(esc(c, 0.7), [52, 40, 96], 0.12),
    c,
    mix(clr(c, 0.26), [255, 238, 186], 0.14),
    mix(clr(c, 0.55), [255, 250, 228], 0.3),
  ];
}

// ---------- pintor ----------
class Pintor {
  constructor(S, escala, mats, pele = {}) {
    this.S = S;
    this.k = ((S - 2) / 32) * escala;
    this.mat = new Int16Array(S * S).fill(-1);
    this.tom = new Int8Array(S * S);
    this.parte = new Int16Array(S * S).fill(-1);
    this.rampas = []; this.contornos = []; this.idx = {}; this.soltos = new Set();
    this.nParte = 0;
    this.detalhe = S >= 28;
    this.fino = S >= 56; // desenho grande: luz em mais tons, textura de cada material e sombras entre as partes (acabamento.js)
    if (this.fino) { this.lum = new Float32Array(S * S); this.pele = pele; }
    for (const [nome, def] of Object.entries(mats)) {
      const [cor, tipo, solto] = Array.isArray(def) ? def : [def];
      this.novoMat(nome, cor, tipo);
      if (solto) this.soltos.add(this.idx[nome]);
    }
  }
  novoMat(nome, cor, tipo) {
    this.idx[nome] = this.rampas.length;
    const r = rampa(cor, tipo);
    this.rampas.push(r.map(hex));
    (this.cores ??= []).push(r); (this.tipos ??= []).push(tipo); (this.nomes ??= []).push(nome);
    this.contornos.push(hex(tipo === "luz" ? mix(r[0], [60, 10, 10], 0.4) : mix(r[0], [14, 8, 22], 0.55)));
  }
  px(x) { return this.S / 2 + (x - 16) * this.k; }
  py(y) { return this.S - 1 - (31 - y) * this.k; }
  ux(i) { return 16 + (i - this.S / 2) / this.k; }
  uy(j) { return 31 - (this.S - 1 - j) / this.k; }

  luz(nx, ny, i, j, op) {
    const z = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    let d = -0.42 * nx - 0.6 * ny + 0.68 * z + (op.luz || 0);
    if (this.detalhe) d += (i + j) & 1 ? 0.045 : -0.045; // pontilhado nas divisas de tom
    let t = 0;
    for (const lim of [-0.1, 0.3, 0.72, 0.93]) if (d > lim) t++;
    if (!op.brilho && t === 4) t = 3;
    return t;
  }

  // preenche uma forma qualquer: teste(u, v) devolve a "normal" {nx, ny} ou null
  forma(x0, y0, x1, y1, teste, mat, op = {}) {
    const S = this.S, id = this.nParte++, novos = [];
    const i0 = Math.max(0, Math.floor(this.px(x0))), i1 = Math.min(S - 1, Math.ceil(this.px(x1)));
    const j0 = Math.max(0, Math.floor(this.py(y0))), j1 = Math.min(S - 1, Math.ceil(this.py(y1)));
    const m0 = this.idx[mat];
    if (m0 === undefined) throw new Error("material " + mat);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const u = this.ux(i + 0.5), v = this.uy(j + 0.5);
        const n = teste(u, v);
        if (!n) continue;
        if (this.fino) { this.porFino(j * S + i, u, v, n, mat, m0, id, op, i, j); novos.push(j * S + i); continue; }
        let m = m0, t = op.tom ?? this.luz(n.nx, n.ny, i, j, op);
        if (op.padrao) {
          const p = op.padrao(u, v, i, j);
          if (typeof p === "number") t += p;
          else if (p) m = this.idx[p];
        }
        const k = j * S + i;
        this.mat[k] = m; this.tom[k] = Math.max(0, Math.min(4, t)); this.parte[k] = id;
        novos.push(k);
      }
    }
    // linha interna onde a parte nova encosta numa parte de trás (dá volume às patas, cabeça...)
    if (this.detalhe && !op.semLinha) {
      const marcar = [];
      for (const k of novos) {
        const i = k % S, j = (k - i) / S;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= S || jj >= S) continue;
          const q = jj * S + ii;
          if (this.parte[q] !== id && this.mat[q] >= 0 && this.parte[q] >= 0) { marcar.push(k); break; }
        }
      }
      if (this.fino) this.entrePartes(marcar, id);
      else for (const k of marcar) this.tom[k] = 0;
    }
    if (!novos.length && op.garantir) { // pecinha pequena demais: pelo menos 1 pixel
      const i = Math.floor(this.px((x0 + x1) / 2)), j = Math.floor(this.py((y0 + y1) / 2));
      if (i >= 0 && j >= 0 && i < S && j < S) { const k = j * S + i; this.mat[k] = m0; this.tom[k] = op.tom ?? 2; this.parte[k] = id; if (this.fino) this.lum[k] = LUM[op.tom ?? 2]; }
    }
    return this;
  }

  el(cx, cy, rx, ry, mat, op = {}) {
    const a = op.ang || 0, c = Math.cos(a), s = Math.sin(a), R = Math.max(rx, ry) * (1 + (op.felpudo || 0)) + 1;
    const fel = op.felpudo || 0, tufos = op.tufos || 9;
    return this.forma(cx - R, cy - R, cx + R, cy + R, (u, v) => {
      const du = u - cx, dv = v - cy;
      let lx = (du * c + dv * s) / rx, ly = (-du * s + dv * c) / ry;
      let r = Math.hypot(lx, ly);
      if (fel) { const lim = 1 + fel * Math.sin(Math.atan2(ly, lx) * tufos); if (r > lim) return null; lx /= lim; ly /= lim; }
      else if (r > 1) return null;
      return { nx: lx * c - ly * s, ny: lx * s + ly * c };
    }, mat, op);
  }

  poli(pts, mat, op = {}) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = (x1 - x0) / 2 || 1, hh = (y1 - y0) / 2 || 1;
    return this.forma(x0, y0, x1, y1, (u, v) => {
      let dentro = false;
      for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
        const [xa, ya] = pts[a], [xb, yb] = pts[b];
        if ((ya > v) !== (yb > v) && u < ((xb - xa) * (v - ya)) / (yb - ya) + xa) dentro = !dentro;
      }
      return dentro ? { nx: ((u - cx) / hw) * 0.8, ny: ((v - cy) / hh) * 0.8 } : null;
    }, mat, op);
  }

  // tubo que afina de r0 para r1 ao longo dos pontos (rabos, patas, pescoços)
  tubo(pts, r0, r1, mat, op = {}) {
    const minimo = op.fino ? 0.55 / this.k : 0;
    const comp = [0];
    for (let a = 1; a < pts.length; a++) comp.push(comp[a - 1] + Math.hypot(pts[a][0] - pts[a - 1][0], pts[a][1] - pts[a - 1][1]));
    const total = comp[comp.length - 1] || 1, R = Math.max(r0, r1, minimo) + 1;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return this.forma(x0 - R, y0 - R, x1 + R, y1 + R, (u, v) => {
      let melhor = null, rel = Infinity;
      for (let a = 1; a < pts.length; a++) {
        const [xa, ya] = pts[a - 1], [xb, yb] = pts[a];
        const dx = xb - xa, dy = yb - ya, L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((u - xa) * dx + (v - ya) * dy) / L2));
        const qx = xa + dx * t, qy = ya + dy * t;
        const r = Math.max(minimo, r0 + (r1 - r0) * ((comp[a - 1] + (comp[a] - comp[a - 1]) * t) / total));
        const d = Math.hypot(u - qx, v - qy) / r;
        if (d < rel) { rel = d; melhor = { nx: (u - qx) / r, ny: (v - qy) / r }; }
      }
      return rel <= 1 ? melhor : null;
    }, mat, op);
  }

  traco(pts, larg, mat, tom = 0, op = {}) {
    return this.tubo(pts, larg / 2, larg / 2, mat, { tom, semLinha: true, fino: true, ...op });
  }

  // folha em forma de "lente" indo de a até b
  folha([ax, ay], [bx, by], larg, mat, op = {}) {
    const pts = [], n = 10, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
    for (let s = 0; s <= n; s++) { const t = s / n, w = Math.sin(Math.PI * t) * larg / 2; pts.push([ax + dx * t + px * w, ay + dy * t + py * w]); }
    for (let s = n - 1; s > 0; s--) { const t = s / n, w = Math.sin(Math.PI * t) * larg / 2; pts.push([ax + dx * t - px * w, ay + dy * t - py * w]); }
    this.poli(pts, mat, op);
    if (this.detalhe && op.nervura !== false) this.traco([[ax + dx * 0.1, ay + dy * 0.1], [ax + dx * 0.8, ay + dy * 0.8]], 0.3, mat, 4);
    return this;
  }

  // labareda de 3 camadas (vermelho, laranja, amarelo) que balança com o quadro
  chama(x, yb, w, h, f, op = {}) {
    if (this.fino) return this.chamaFina(x, yb, w, h, f);
    const b = (f ? 1 : -1) * w * 0.22;
    for (const [mat, s] of [["chama0", 1], ["chama1", 0.66], ["chama2", 0.34]]) {
      const ww = w * s, hh = h * (0.4 + 0.6 * s);
      this.poli([
        [x - ww, yb], [x - ww * 0.85, yb - hh * 0.45], [x - ww * 0.4 + b * 0.4, yb - hh * 0.62], [x - ww * 0.1 + b, yb - hh],
        [x + ww * 0.25, yb - hh * 0.55], [x + ww * 0.5 - b * 0.6, yb - hh * 0.82], [x + ww * 0.85, yb - hh * 0.35], [x + ww, yb],
        [x + ww * 0.7, yb + ww * 0.55], [x, yb + ww * 0.75], [x - ww * 0.7, yb + ww * 0.55],
      ], mat, { tom: 2, semLinha: true, ...op });
    }
    return this;
  }

  faisca(pts, mat = "faisca") {
    return this.traco(pts, 0.55, mat, 3);
  }

  olho(x, y, r, op = {}) {
    if (this.fino) return this.olhoFino(x, y, r, op);
    const ci = this.px(x), cj = this.py(y), rp = r * 1.2 * this.k;
    const escuro = op.esclera === "escura";
    if (rp < 1.5) { // no mapa: pupila de 1 pixel com um brilho em cima
      const i = Math.floor(ci), j = Math.floor(cj);
      this.pix(i, j, op.glow || "#140a16");
      if (rp >= 0.8 && !op.glow) this.pix(i, j - 1, escuro ? op.iris : "#fffbe8");
      return this;
    }
    const iris = rgb(op.iris || "#3a2414"), alto = 1.2, grande = rp >= 2.8;
    const fundo = hex(mix(iris, [10, 6, 16], 0.55));
    for (let j = Math.floor(cj - rp * alto - 1); j <= cj + rp * alto + 1; j++) {
      for (let i = Math.floor(ci - rp - 1); i <= ci + rp + 1; i++) {
        const du = (i + 0.5 - ci) / rp, dv = (j + 0.5 - cj) / (rp * alto);
        const q = du * du + dv * dv;
        if (q > 1) continue;
        if (op.bravo && dv < -0.25 - du * 0.6) continue; // pálpebra cortando = olhar bravo
        let c;
        if (op.glow) c = dv < -0.1 ? hex(clr(rgb(op.glow), 0.5)) : op.glow;
        else if (!grande) c = dv > 0.3 ? hex(iris) : fundo; // olho pequeno: bolinha escura e brilhante
        else {
          const di = Math.hypot(du + 0.2, dv - 0.05);
          if (di < 0.3) c = "#0d0610";
          else if (di < 0.66) c = hex(dv > 0.2 ? clr(iris, 0.3) : iris);
          else c = escuro ? "#1c1014" : dv > 0.4 ? "#c8d0e6" : "#f6f3ff";
        }
        this.pix(i, j, c);
      }
    }
    if (!op.glow) {
      const hi = Math.floor(ci - rp * 0.35), hj = Math.floor(cj - rp * 0.45);
      this.pix(hi, hj, "#ffffff");
      if (rp >= 2.2) this.pix(hi, hj + 1, "#ffffff");
    }
    return this;
  }

  pix(i, j, cor) {
    if (i < 0 || j < 0 || i >= this.S || j >= this.S) return;
    if (this.idx[cor] === undefined) this.novoMat(cor, cor, "plano");
    const k = j * this.S + i;
    this.mat[k] = this.idx[cor]; this.tom[k] = 2; this.parte[k] = -2; if (this.fino) this.lum[k] = 0.5;
  }
  ponto(x, y, mat, tom = 2) {
    const i = Math.floor(this.px(x)), j = Math.floor(this.py(y));
    if (i < 0 || j < 0 || i >= this.S || j >= this.S) return this;
    if (this.fino) { const l = Math.max(1, Math.round(this.k * 0.45)); for (let a = 0; a < l; a++) for (let b = 0; b < l; b++) { const q = (j + a) * this.S + i + b; if (i + b < this.S && j + a < this.S) { this.mat[q] = this.idx[mat]; this.lum[q] = LUM[tom]; this.parte[q] = -2; } } return this; }
    const k = j * this.S + i;
    this.mat[k] = this.idx[mat]; this.tom[k] = tom; this.parte[k] = -2;
    return this;
  }

  imagem() {
    if (this.fino) return this.imagemFina();
    const S = this.S, c = document.createElement("canvas");
    c.width = c.height = S;
    const ctx = c.getContext("2d"), img = ctx.createImageData(S, S), d = img.data;
    const pinta = (k, h) => { const [r, g, b] = rgb(h); d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = 255; };
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const k = j * S + i, m = this.mat[k];
        if (m >= 0) { pinta(k, this.rampas[m][this.tom[k]]); continue; }
        for (const [di, dj] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { // contorno escuro em volta
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= S || jj >= S) continue;
          const q = this.mat[jj * S + ii];
          if (q >= 0 && !this.soltos.has(q)) { pinta(k, this.contornos[q]); break; }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
}

Object.assign(Pintor.prototype, acabamento({ rgb, mix, clr, hex }));

// ---------- moldes das espécies (olhando para a esquerda, chão em y = 31) ----------
const CHAMAS = { chama0: ["#d8381c", "luz"], chama1: ["#ff8c22", "luz"], chama2: ["#ffe45c", "luz"] };
const FAISCA = { faisca: ["#fff6a8", "luz", 1], faisca2: ["#8ff0ff", "luz", 1] };
const creme = (c, t = 0.6) => misturar(c, "#f6e6c8", t);

function semente(s) { let h = 2166136261 >>> 0; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); }

const MOLDES = {
  ratilho: {
    mats: (c) => ({ corpo: c, barriga: creme(c), rosa: "#e89aa4", dente: "#fff8ea" }),
    desenhar(p) {
      p.tubo([[24, 26], [28.5, 24.5], [30.5, 19], [28, 14.5]], 1.2, 0.45, "rosa");
      p.el(14.5, 13.5, 2.5, 3.1, "corpo", { ang: 0.35 });
      p.el(18, 24, 8, 5.8, "corpo", { brilho: 1 });
      p.el(15, 26.5, 5, 2.8, "barriga", { semLinha: 1 });
      p.el(22.5, 27.5, 3.3, 3.2, "corpo");
      p.el(21.5, 30.2, 2.2, 1.1, "rosa");
      p.el(12.5, 29.8, 1.9, 1.3, "rosa"); p.el(16.5, 30, 1.9, 1.2, "rosa");
      p.el(9.5, 19.5, 5.5, 4.9, "corpo", { brilho: 1 });
      p.el(5, 21.6, 3.2, 2.3, "barriga", { semLinha: 1 });
      p.el(2.3, 21, 1, 0.9, "rosa", { garantir: 1 });
      p.el(4.2, 24, 0.7, 0.9, "dente", { semLinha: 1 });
      p.el(11, 13.5, 3, 3.7, "corpo", { ang: -0.2 });
      p.el(11, 14, 1.8, 2.4, "rosa", { ang: -0.2, semLinha: 1 });
      p.olho(8, 18.5, 1.7);
      if (p.detalhe) { p.traco([[4, 22], [0.6, 21.2]], 0.3, "corpo", 0); p.traco([[4, 22.6], [0.8, 23.4]], 0.3, "corpo", 0); }
    },
  },
  ratazor: {
    mats: (c) => ({ corpo: c, barriga: creme(c, 0.45), escuro: misturar(c, "#1e1418", 0.45), rosa: "#d98a8e", dente: "#fff4d8" }),
    desenhar(p) {
      p.tubo([[26, 25], [30, 22], [31, 16], [28.5, 11]], 1.8, 0.5, "rosa", { padrao: (u, v) => (Math.floor(v * 0.9) % 2 ? -1 : 0) });
      p.el(24, 28, 3.4, 3, "escuro");
      for (const [a, b, c] of [[11, 15, 14], [14.5, 11.5, 18], [19, 11, 22], [23, 13.5, 26.5], [26, 17, 28.5]])
        p.poli([[a, 18], [(a + c) / 2 + 0.5, b], [c, 18.5]], "escuro");
      p.el(18.5, 21.5, 9.5, 7.3, "corpo", { brilho: 1 });
      p.el(15, 25.5, 6, 3.4, "barriga", { semLinha: 1 });
      p.el(23.5, 26, 4, 4.3, "corpo");
      p.el(23, 30.2, 2.6, 1.2, "rosa");
      p.tubo([[13, 25], [12, 30]], 1.8, 1.7, "corpo"); p.el(11.5, 30.3, 2.4, 1.1, "rosa");
      p.el(14.5, 11.5, 2.6, 3, "escuro", { ang: 0.5 });
      p.el(8.5, 16.5, 6, 5.2, "corpo", { brilho: 1 });
      p.el(3.8, 19, 3.6, 2.6, "barriga", { semLinha: 1 });
      p.el(0.9, 18.4, 1, 1, "rosa", { garantir: 1 });
      p.poli([[2.5, 21], [3.4, 24.2], [4.4, 21]], "dente", { tom: 3 }); p.poli([[4.5, 21.2], [5.3, 23.6], [6.2, 21.2]], "dente", { tom: 3 });
      p.poli([[8.5, 13], [9.5, 7], [13, 11.5]], "corpo"); p.poli([[9.6, 12], [10, 8.6], [12, 11.4]], "rosa", { semLinha: 1 });
      p.olho(6.8, 15.5, 1.7, { bravo: 1, iris: "#c0302a" });
      p.traco([[5, 13.4], [9.5, 14.2]], 0.6, "escuro", 0);
      if (p.detalhe) p.traco([[10, 18], [12, 21]], 0.35, "escuro", 0); // cicatriz
    },
  },
  brotinho: {
    mats: (c) => ({ corpo: c, barriga: misturar(c, "#f4ffd0", 0.55), caule: misturar(c, "#3a6a20", 0.4), folha: misturar(c, "#8ae05a", 0.3), raiz: "#8a6a44", bochecha: "#ff9ab0" }),
    desenhar(p, f) {
      const s = f ? 0.6 : 0;
      p.tubo([[16, 18], [16.5, 14], [18, 11.5]], 0.9, 0.6, "caule");
      p.folha([18, 11.5], [9.5, 7 + s], 3.6, "folha");
      p.folha([18, 11.5], [26.5, 8.5 - s], 3, "folha");
      p.el(20, 30.2, 2.6, 1.4, "raiz");
      p.el(16, 24, 8.5, 7, "corpo", { brilho: 1 });
      p.el(14.5, 26.5, 5.5, 3.6, "barriga", { semLinha: 1 });
      p.el(11.5, 30.3, 2.6, 1.4, "raiz");
      p.olho(11.5, 23, 2); p.olho(17.5, 23, 1.6);
      p.el(9, 26, 1.3, 0.75, "bochecha", { tom: 2, semLinha: 1 });
      if (p.detalhe) p.traco([[12.5, 26.8], [14, 27.3]], 0.4, "caule", 0);
    },
  },
  folhagudo: {
    mats: (c) => ({ corpo: c, barriga: misturar(c, "#eaffc0", 0.5), folha: misturar(c, "#9ae060", 0.35), escuro: misturar(c, "#12301a", 0.4) }),
    desenhar(p, f) {
      const s = f ? 0.7 : 0;
      p.tubo([[22, 27], [27, 26.5], [29.5, 22]], 2.5, 1.2, "corpo");
      p.folha([29.5, 22.5], [31, 14 + s], 3.2, "folha");
      p.el(21, 26.5, 3, 4, "escuro"); p.el(20.5, 30.3, 3, 1.1, "escuro");
      p.el(17, 21, 6.5, 8, "corpo", { brilho: 1, ang: 0.15 });
      p.el(14.6, 22.5, 3.4, 6, "barriga", { ang: 0.15, semLinha: 1, padrao: (u, v) => (Math.floor(v) % 2 ? 0 : -1) });
      p.el(15.5, 27.5, 3, 3.5, "corpo"); p.el(13.5, 30.3, 3, 1.1, "corpo");
      p.folha([16, 14.5], [21, 12.5], 2, "folha"); p.folha([15, 15], [18.5, 10.5], 2, "folha");
      p.folha([13, 19], [8.5, 14.5 - s], 2.2, "folha");
      p.tubo([[14, 18], [10.5, 21], [9, 23.5]], 1.4, 1.1, "corpo");
      p.el(11, 11.5, 5.6, 4.6, "corpo", { brilho: 1 });
      p.el(6.5, 13.2, 3.3, 2.4, "corpo");
      p.folha([13, 8.2], [19.5, 2 + s], 2.8, "folha");
      p.folha([14.5, 9.5], [22, 6.5 + s], 2.3, "folha");
      p.folha([11, 7.5], [13.5, 1.5], 2, "folha");
      p.olho(9, 10.5, 1.8, { bravo: 1, iris: "#c88a10" });
      p.traco([[4, 14], [8.5, 14.3]], 0.4, "escuro", 0);
    },
  },
  cactorr: {
    mats: (c) => ({ corpo: c, escuro: misturar(c, "#24401a", 0.4), espinho: "#fff6d6", flor: "#ff5aa0", miolo: "#ffd84a", boca: "#3a1820", dente: "#fff8e0" }),
    desenhar(p) {
      const costela = (u) => ((((u - 16) * 0.75) % 2) + 2) % 2 < 0.35 ? -1 : 0;
      p.tubo([[22, 18], [27, 17], [27.5, 11], [27, 7.5]], 2.3, 2, "corpo", { padrao: (u, v) => (Math.abs(u - 27.3) < 0.5 ? -1 : 0) });
      p.el(12, 29, 3, 2.6, "escuro"); p.el(20, 29, 3, 2.6, "escuro");
      p.el(16, 18.5, 7.2, 11.5, "corpo", { brilho: 1, padrao: costela });
      p.tubo([[10, 20], [5, 19], [4.5, 13.5]], 2.2, 1.9, "corpo", { padrao: (u, v) => (v < 18 && Math.abs(u - 4.6) < 0.5 ? -1 : 0) });
      const r = semente("cactorr");
      for (let n = 0; n < 22; n++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r());
        p.ponto(16 + Math.cos(a) * 6.5 * d, 19 + Math.sin(a) * 10 * d, "espinho", 3);
      }
      for (const [x, y] of [[27.5, 12], [26.6, 15], [4.6, 15], [5.5, 18.2]]) p.ponto(x, y, "espinho", 3);
      p.traco([[10.5, 16.5], [16.5, 17.2]], 1.2, "boca", 2);
      p.poli([[11.5, 16.2], [12.2, 18.4], [12.9, 16.3]], "dente", { tom: 3, semLinha: 1 });
      p.poli([[14.6, 16.6], [15.3, 18.6], [16, 16.7]], "dente", { tom: 3, semLinha: 1 });
      p.olho(12.5, 12.5, 1.9, { bravo: 1, iris: "#a01830" }); p.olho(17.8, 12.5, 1.5, { bravo: 1, iris: "#a01830" });
      for (let a = 0; a < 5; a++) p.el(17 + Math.cos(a * 1.257) * 1.9, 6.6 + Math.sin(a * 1.257) * 1.4, 1.4, 1.1, "flor", { ang: a * 1.257, brilho: 1 });
      p.el(17, 6.6, 1, 0.9, "miolo", { garantir: 1 });
    },
  },
  arvoredo: {
    mats: (c) => ({ corpo: c, casca: "#6e4a2c", folha2: misturar(c, "#8ade58", 0.4), musgo: misturar(c, "#b0d860", 0.3), flor: "#ffb0d0", olhoLuz: ["#ffe066", "luz"] }),
    desenhar(p, f) {
      const veio = (u, v) => (Math.sin(u * 2.3 + Math.sin(v * 0.8) * 1.5) > 0.72 ? -1 : 0);
      for (const x of [25, 28.5]) { p.tubo([[x, 21], [x + 0.3, 30]], 2, 2.3, "casca", { padrao: veio }); p.poli([[x - 2.5, 31], [x, 28], [x + 3, 31]], "casca"); }
      p.el(18, 20, 11.5, 6.2, "casca", { padrao: veio });
      for (const x of [9.5, 14]) { p.tubo([[x, 22], [x - 0.3, 30]], 2.2, 2.5, "casca", { padrao: veio }); p.poli([[x - 3, 31], [x - 0.3, 28], [x + 2.5, 31]], "casca"); }
      p.el(26.5, 14, 5, 4.5, "corpo", { felpudo: 0.13, tufos: 10 });
      p.el(21, 10, 7.5, 6, "corpo", { felpudo: 0.12, tufos: 11, brilho: 1 });
      p.el(14, 12.5, 7, 5.5, "corpo", { felpudo: 0.12, tufos: 11, brilho: 1 });
      for (const [x, y] of [[13, 9.5], [20, 6.5], [24.5, 9], [17, 12]]) p.el(x, y, 2.4, 1.7, "folha2", { felpudo: 0.2, tufos: 7, semLinha: 1 });
      for (const [x, y] of [[11, 13], [22, 12.5], [27, 11.5], [17.5, 8]]) p.el(x, y + (f ? 0.3 : 0), 0.8, 0.8, "flor", { tom: 3, semLinha: 1, garantir: 1 });
      p.el(17, 16.5, 9, 1.4, "musgo", { semLinha: 1 });
      p.traco([[7, 16], [5.5, 12], [3.5, 10]], 1.1, "casca", 2); p.traco([[5.8, 13], [8.5, 10.5]], 0.9, "casca", 2);
      p.el(6, 20, 5, 4.4, "casca", { padrao: veio, brilho: 1 });
      p.el(5.5, 16.8, 3, 1.1, "musgo", { semLinha: 1 });
      p.olho(4.2, 19.5, 1.5, { iris: "#ffd94a", esclera: "escura", bravo: 1, glow: "#ffe066" });
      p.traco([[2, 22.5], [6.5, 22.8]], 0.5, "casca", 0);
    },
  },
  brasito: {
    mats: (c) => ({ corpo: c, barriga: "#ffd27a", escuro: "#4a1a10", ...CHAMAS }),
    desenhar(p, f) {
      p.tubo([[23, 25.5], [27, 23.5], [28.5, 20]], 1.6, 1.1, "corpo");
      p.chama(28.5, 20.5, 2.6, 7.5, f);
      p.el(22, 28, 3, 3, "corpo");
      p.poli([[13, 15], [15.5, 10.5], [16.8, 15.5]], "corpo");
      p.el(18, 24.5, 7, 5.3, "corpo", { brilho: 1 });
      p.el(15, 27, 4.5, 2.8, "barriga", { semLinha: 1 });
      p.el(12.8, 29.4, 1.9, 1.8, "corpo"); p.el(16.8, 29.6, 1.9, 1.6, "corpo");
      p.chama(12, 14.5, 1.9, 5, 1 - f);
      p.el(10, 19, 6, 5.2, "corpo", { brilho: 1 });
      p.el(5.6, 21.5, 3.1, 2.2, "barriga", { semLinha: 1 });
      p.el(2.9, 20.8, 0.9, 0.8, "escuro", { garantir: 1 });
      p.poli([[8.6, 15], [10, 9.5], [13.3, 14.6]], "corpo"); p.poli([[9.8, 14.2], [10.4, 11.4], [12, 14]], "barriga", { semLinha: 1 });
      p.olho(8, 18.5, 1.8, { iris: "#6a2808" });
      if (p.detalhe) p.traco([[4, 23.2], [5.5, 23.8], [6.5, 23.4]], 0.4, "escuro", 0);
    },
  },
  fornalhao: {
    mats: (c) => ({ corpo: c, barriga: "#ffc070", placa: "#4a3a38", brasa: ["#ff7a1a", "luz"], ...CHAMAS }),
    desenhar(p, f) {
      p.tubo([[24, 22], [29, 20], [30.5, 16]], 2, 1.3, "corpo");
      p.chama(30.5, 16.5, 3, 8.5, f);
      p.tubo([[23, 24], [24, 30]], 2.6, 2.4, "corpo"); p.el(24, 30.3, 3, 1.2, "placa");
      p.chama(13, 15.5, 4.2, 9.5, 1 - f);
      p.el(18, 21, 10, 7, "corpo", { brilho: 1 });
      for (const pts of [[[12, 15.5], [15, 11], [18, 15.3]], [[17, 14.8], [20, 10.5], [23, 15.2]], [[22, 15.6], [25, 12], [27.5, 17.5]]]) p.poli(pts, "placa", { luz: 0.2 });
      p.el(16.5, 25, 5.2, 3, "placa");
      p.el(16.5, 25, 4, 2.1, "brasa", { tom: f ? 3 : 2, semLinha: 1 });
      if (p.detalhe) for (const x of [14.5, 16.5, 18.5]) p.traco([[x, 23], [x, 27]], 0.5, "placa", 1);
      p.tubo([[12.5, 24], [11.5, 30]], 2.4, 2.3, "corpo"); p.el(11.3, 30.3, 3, 1.2, "placa");
      p.el(8, 17, 5.5, 5, "corpo", { brilho: 1 });
      p.el(4.8, 20, 3.8, 2.4, "corpo");
      p.el(1.6, 19, 0.9, 0.8, "placa", { garantir: 1 });
      p.poli([[8.5, 12.8], [10.8, 8.2], [11.8, 13.3]], "placa", { luz: 0.3 });
      p.olho(6.6, 16, 1.8, { bravo: 1, iris: "#ffb000" });
      p.traco([[2, 21.6], [7, 21.8]], 0.4, "placa", 0);
    },
  },
  magmordo: {
    mats: (c) => ({ corpo: c, crosta: "#3e2c2c", lava: ["#ff6a1a", "luz"], lava2: ["#ffd04a", "luz"], dente: "#fff0d0", ...CHAMAS }),
    desenhar(p, f) {
      const brilho = { tom: f ? 3 : 2 };
      p.tubo([[25, 24], [29.5, 25], [31.5, 29]], 3, 1.4, "crosta");
      p.tubo([[24, 22], [25, 30]], 3.2, 3, "crosta");
      p.chama(18.5, 6.5, 2.4, 6.5, f);
      p.poli([[12.5, 13], [16, 5.5], [21, 5.5], [25, 13]], "crosta", { luz: 0.15 });
      p.el(18.5, 6, 2.6, 0.9, "lava2", { tom: 3, semLinha: 1 });
      p.traco([[17, 6.5], [15.5, 10]], 0.7, "lava", brilho.tom); p.traco([[20, 6.5], [21.5, 9], [21, 11.5]], 0.7, "lava", brilho.tom);
      p.el(18, 19, 11.5, 8.5, "crosta", { brilho: 1 });
      for (const pts of [[[9.5, 15], [12.5, 18.5], [11.5, 23]], [[17.5, 13], [18.5, 18], [22, 20], [21, 25]], [[25, 14.5], [27.5, 19]], [[13.5, 21], [16, 26]]])
        p.traco(pts, 0.8, "lava", brilho.tom);
      p.tubo([[11, 22], [10, 30]], 3.3, 3, "crosta");
      for (const x of [7.5, 9.5, 11.5]) p.poli([[x, 30], [x + 0.7, 31.6], [x + 1.4, 30]], "dente", { tom: 2, semLinha: 1 });
      p.poli([[6.8, 14], [9.5, 7.5], [11, 14]], "corpo", { luz: 0.2 });
      p.el(7, 18, 6, 5, "crosta", { brilho: 1 });
      p.el(5.5, 22.2, 5.2, 2.4, "crosta");
      p.traco([[1.5, 20.8], [9.5, 21.2]], 0.9, "lava", brilho.tom);
      for (const x of [2.5, 5, 7.5]) p.poli([[x, 20.3], [x + 0.6, 22.2], [x + 1.2, 20.3]], "dente", { tom: 3, semLinha: 1 });
      p.olho(5.3, 16.5, 1.7, { bravo: 1, iris: "#ffd04a", esclera: "escura", glow: "#ffd04a" });
    },
  },
  cinzarion: {
    mats: (c) => ({ corpo: c, cinza: "#6a6274", barriga: "#ffe0a8", ...CHAMAS }),
    desenhar(p, f) {
      p.chama(28.5, 22, 4, 13, f);
      p.tubo([[24.5, 22], [28, 21]], 2, 1.6, "corpo");
      p.tubo([[24, 22], [25.5, 26], [23.5, 30.3]], 1.9, 1.5, "cinza"); p.el(23, 30.4, 2.1, 0.9, "cinza");
      p.chama(20, 16, 3, 10, 1 - f);
      p.el(18, 20, 9.5, 5.5, "corpo", { brilho: 1, ang: -0.08, padrao: (u, v) => (Math.sin(u * 1.5 - v * 0.9) > 0.84 && v < 21 ? "cinza" : 0) });
      p.el(15.5, 23.3, 5.5, 2.2, "barriga", { semLinha: 1 });
      p.chama(14.5, 15.5, 3, 9, f);
      p.tubo([[15.5, 23], [16, 30.3]], 1.6, 1.4, "corpo");
      p.tubo([[12, 22], [11.5, 30.3]], 1.9, 1.5, "corpo"); p.el(11, 30.4, 2.1, 0.9, "cinza");
      p.chama(12, 12.5, 2.5, 6.5, 1 - f);
      p.el(9, 15.5, 5, 4.2, "corpo", { brilho: 1, ang: -0.3 });
      p.poli([[5.5, 14.5], [0.8, 17.4], [5.6, 19.2]], "corpo");
      p.el(0.9, 17.2, 0.8, 0.8, "cinza", { garantir: 1 });
      p.poli([[9, 12.2], [10.6, 5.2], [13, 11.6]], "cinza", { luz: 0.2 });
      p.olho(7.3, 14.5, 1.6, { bravo: 1, iris: "#ff3a1a" });
    },
  },
  gotalim: {
    mats: (c) => ({ corpo: c, barriga: "#c4ecff", barbatana: misturar(c, "#8ad8ff", 0.45), branco: ["#ffffff", "plano", 1], bolha: ["#bfeaff", "plano", 1], escuro: "#16305a" }),
    desenhar(p, f) {
      p.poli([[22, 27], [28, 24.5], [27, 30.5]], "barbatana");
      p.tubo([[16.5, 18], [17, 13], [19.5, 10], [22.5, 10.5]], 3.4, 0.7, "corpo", { brilho: 1 });
      p.el(16, 23.5, 8.3, 7.2, "corpo", { brilho: 1 });
      p.el(14, 26.5, 5.2, 3.4, "barriga", { semLinha: 1 });
      p.poli([[20.5, 22.5], [26, 21], [23.5, 26]], "barbatana");
      p.el(11.5, 30.3, 2.2, 1.3, "corpo"); p.el(19, 30.3, 2.2, 1.3, "corpo");
      p.el(20, 18.5, 1.1, 1.9, "branco", { semLinha: 1, ang: -0.4 });
      p.olho(11.5, 22, 2.1, { iris: "#1a4a9a" }); p.olho(17.5, 22, 1.7, { iris: "#1a4a9a" });
      p.el(13.5, 26.2, 0.9, 0.8, "escuro", { semLinha: 1, garantir: 1 });
      if (p.detalhe) { const y = f ? 9 : 11; p.el(9, y, 1.1, 1.1, "bolha", { semLinha: 1 }); p.ponto(8.6, y - 0.4, "branco"); p.el(6.5, y + 4, 0.7, 0.7, "bolha", { semLinha: 1 }); }
    },
  },
  marolha: {
    mats: (c) => ({ corpo: c, barriga: "#a9d8ff", barbatana: misturar(c, "#6ac8ff", 0.4), espuma: "#f4ffff", escuro: "#10224a" }),
    desenhar(p, f) {
      p.poli([[25, 25], [31, 19.5], [29.8, 25.5], [31.8, 30.5], [25, 28.5]], "barbatana");
      const o = f ? 0.6 : 0;
      for (const [a, b, c] of [[12.5, 15 + o, 17.5], [17, 12.5 - o, 22], [21.5, 14 + o, 26]]) {
        p.poli([[a, 19], [a + 1.5, b + 1.5], [b > 14 ? a + 3 : a + 3.5, b], [c, 19.5]], "barbatana");
        p.el(a + 3, b + 0.3, 1.3, 0.8, "espuma", { semLinha: 1, tom: 3 });
      }
      p.el(18, 23, 9, 6, "corpo", { brilho: 1 });
      p.el(15, 26, 6, 2.8, "barriga", { semLinha: 1, padrao: (u) => (Math.sin(u * 2) > 0.8 ? -1 : 0) });
      p.el(13, 29.5, 3, 1.6, "barbatana"); p.el(22, 29.5, 3, 1.6, "barbatana");
      p.poli([[11, 16], [13.5, 12.5], [14, 17]], "barbatana");
      p.el(9, 19, 5.5, 5, "corpo", { brilho: 1 });
      p.el(5, 21.2, 3.1, 2.2, "barriga", { semLinha: 1 });
      p.el(2.3, 20.4, 0.9, 0.8, "escuro", { garantir: 1 });
      p.olho(8, 18, 1.8, { iris: "#0a3a7a" });
      if (p.detalhe) { p.traco([[3.8, 21.5], [0.6, 21]], 0.3, "escuro", 0); p.traco([[3.8, 22.2], [0.8, 23]], 0.3, "escuro", 0); }
    },
  },
  glacimar: {
    mats: (c) => ({ corpo: c, barriga: "#ffffff", escuro: "#3a7fa8", gelo: ["#e8fbff", "plano"], cristal: misturar(c, "#ffffff", 0.5), brilho: ["#ffffff", "plano", 1] }),
    desenhar(p, f) {
      p.tubo([[22, 27], [28, 28.5], [31.5, 25]], 3, 0.9, "corpo");
      p.poli([[22, 28], [26.5, 31.5], [19, 31]], "escuro");
      for (const pts of [[[16, 19], [17.5, 11], [19.8, 19]], [[20.5, 19.5], [23, 13], [24.3, 20.5]], [[24.5, 21.5], [27, 17.5], [27.5, 23]]]) p.poli(pts, "cristal", { brilho: 1, luz: 0.3 });
      p.el(18, 24, 9, 6, "corpo", { brilho: 1 });
      p.el(16, 27, 6, 2.6, "barriga", { semLinha: 1 });
      p.poli([[12.5, 27], [8.5, 31.5], [16.5, 30.5]], "escuro");
      p.tubo([[13, 22], [9.5, 15.5], [8.5, 9.5]], 3.3, 2.3, "corpo", { brilho: 1 });
      p.poli([[10.5, 14], [13.8, 9.5], [13.2, 16]], "cristal", { brilho: 1, luz: 0.3 });
      p.poli([[9.3, 6.5], [11.8, 1.5], [12, 8]], "cristal", { brilho: 1, luz: 0.3 });
      p.el(7, 8, 4.5, 3.5, "corpo", { brilho: 1, ang: -0.15 });
      p.poli([[4, 7], [0.4, 9.6], [5, 10.8]], "corpo");
      p.olho(5.8, 7.6, 1.4, { bravo: 1, iris: "#1aa0d8" });
      const r = semente("glacimar" + f);
      for (let n = 0; n < 4; n++) p.ponto(10 + r() * 20, 12 + r() * 12, "brilho");
    },
  },
  abissauro: {
    mats: (c) => ({ corpo: c, barriga: "#3a6ab0", nadadeira: misturar(c, "#0a1840", 0.35), luz: ["#7ff7ff", "luz"], dente: "#f4f8ff" }),
    desenhar(p, f) {
      p.tubo([[24, 25], [29.5, 26.5], [31.5, 23]], 3.5, 1, "corpo");
      p.poli([[30, 24], [32, 18.5], [32, 28]], "nadadeira");
      p.tubo([[23, 24], [24, 30]], 3, 2.8, "nadadeira");
      p.poli([[11, 15], [14, 8], [17.5, 12.5], [21, 7], [25, 13.5], [26.5, 17], [12, 17]], "nadadeira", { padrao: (u) => (Math.abs(u - 14) < 0.4 || Math.abs(u - 21) < 0.4 ? -1 : 0) });
      p.el(18, 21, 11, 8, "corpo", { brilho: 1 });
      p.el(15.5, 25.5, 7.5, 3.4, "barriga", { semLinha: 1 });
      for (const [x, y] of [[14, 19], [18.5, 17], [22.5, 19.5], [25.5, 21.5], [19.5, 22]]) p.el(x, y, 0.75, 0.75, "luz", { tom: f ? 4 : 3, semLinha: 1, garantir: 1 });
      p.tubo([[11, 23], [10.5, 30]], 3, 2.8, "corpo");
      p.traco([[8, 12.5], [7, 8], [3.5, 6.5]], 0.6, "corpo", 1);
      p.el(3.2, 7.2, f ? 1.5 : 1.2, f ? 1.5 : 1.2, "luz", { tom: 4, semLinha: 1, garantir: 1 });
      p.el(7, 17, 6, 5, "corpo", { brilho: 1 });
      p.el(5.5, 21.2, 5.2, 2.5, "corpo");
      p.traco([[1.5, 19.7], [10, 20.1]], 0.8, "nadadeira", 0);
      for (const x of [2, 4.2, 6.4, 8.4]) p.poli([[x, 19.3], [x + 0.6, 21.5], [x + 1.2, 19.4]], "dente", { tom: 3, semLinha: 1 });
      p.olho(6.5, 15.4, 1.5, { bravo: 1, iris: "#7ff7ff" });
    },
  },
  faiscol: {
    mats: (c) => ({ corpo: c, listra: "#3a2f2a", barriga: "#fff3c0", escuro: "#2a1a14", ...FAISCA }),
    desenhar(p, f) {
      p.poli([[22, 24.5], [27.5, 21], [25.5, 19], [31, 13], [29, 18], [31.3, 19], [25.5, 26.5]], "corpo", { brilho: 1, padrao: (u, v) => (Math.abs(u + v * 0.6 - 37) < 0.7 ? "listra" : 0) });
      p.el(22, 28, 3, 3, "corpo");
      p.poli([[12.5, 16], [13, 10], [15.8, 15.2]], "corpo"); p.poli([[12.7, 13], [13, 10], [14.3, 12.4]], "listra", { semLinha: 1 });
      p.el(17, 24.5, 8, 4.8, "corpo", { brilho: 1, padrao: (u, v) => (v < 23.5 && Math.sin(u * 1.7) > 0.75 ? "listra" : 0) });
      p.el(14, 27.2, 4.5, 2.2, "barriga", { semLinha: 1 });
      p.el(12.5, 29.6, 1.8, 1.6, "corpo"); p.el(16, 29.8, 1.8, 1.4, "corpo");
      p.el(9, 20, 5, 4.5, "corpo", { brilho: 1 });
      p.el(5, 22, 2.8, 2, "barriga", { semLinha: 1 });
      p.el(2.5, 21.3, 0.8, 0.8, "escuro", { garantir: 1 });
      p.poli([[8, 16.6], [8.5, 10.5], [11.5, 15.6]], "corpo"); p.poli([[8.2, 13], [8.5, 10.5], [9.9, 12.4]], "listra", { semLinha: 1 });
      p.olho(7.5, 19.5, 1.7, { iris: "#1a3a6a" });
      if (f) { p.faisca([[24, 15], [25.5, 13.5], [24.5, 12.5], [26.5, 10.5]]); p.faisca([[4, 15.5], [3, 14], [4, 13], [2.5, 11.5]], "faisca2"); }
      else { p.faisca([[19, 15.5], [20.5, 14], [19.5, 13], [21.5, 11.5]], "faisca2"); p.faisca([[29, 24], [31, 23.5], [30, 22], [32, 21]]); }
    },
  },
  voltaurus: {
    mats: (c) => ({ corpo: c, crina: "#2a2238", chifre: "#f4f0e0", casco: "#3a2f2a", focinho: misturar(c, "#fff0c0", 0.4), ...FAISCA }),
    desenhar(p, f) {
      p.tubo([[26, 20.5], [29, 23], [30, 26.5]], 0.7, 0.6, "corpo", { fino: 1 }); p.el(30, 27.5, 1.3, 1.8, "crina");
      p.tubo([[24, 23], [25, 30]], 2.6, 2.3, "corpo"); p.el(25, 30.3, 2.6, 1.2, "casco");
      p.tubo([[11.5, 13.5], [12.5, 9.5], [11, 7]], 1.2, 0.5, "chifre");
      p.el(18, 20, 10.5, 7, "corpo", { brilho: 1 });
      if (p.detalhe) for (const pts of [[[18, 15], [20, 18], [18.5, 19], [21, 23]], [[23.5, 15.5], [25.5, 18.5], [24, 19.5], [26, 23]]]) p.traco(pts, 0.7, "crina", 2);
      p.el(13, 14.5, 5.8, 4.8, "crina", { felpudo: 0.15, tufos: 8 });
      p.tubo([[12, 23], [11.5, 30]], 2.6, 2.3, "corpo"); p.el(11.5, 30.3, 2.6, 1.2, "casco");
      p.tubo([[15.5, 24], [16, 30]], 2.2, 2, "corpo"); p.el(16, 30.3, 2.3, 1.1, "casco");
      p.el(7, 17.5, 5, 4.5, "corpo", { brilho: 1 });
      p.el(4, 20.2, 3.2, 2.5, "focinho");
      p.ponto(2.3, 20.2, "casco"); p.ponto(4, 20.6, "casco");
      p.tubo([[8, 13.5], [6, 10], [3, 9.5]], 1.2, 0.5, "chifre", { brilho: 1 });
      p.olho(6.5, 16.5, 1.5, { bravo: 1, iris: "#5ae0ff" });
      const z = f ? 1 : -1;
      p.faisca([[3, 9.5], [5, 7.5 + z], [6.5, 9.5 - z], [8.5, 6.5 + z], [11, 7]]);
      if (f) p.faisca([[27, 14], [28.5, 12], [27.5, 11], [29.5, 9]], "faisca2");
    },
  },
  pedrisco: {
    mats: (c) => ({ corpo: c, pedra: misturar(c, "#d8d0c0", 0.35), pedra2: misturar(c, "#2a2420", 0.3), musgo: "#6aa84a", escuro: "#2a2018" }),
    desenhar(p) {
      p.el(20.5, 30.2, 2.6, 1.6, "pedra2");
      p.el(16, 23.5, 9, 7.5, "corpo", { brilho: 1, padrao: (u, v, i, j) => ((i * 7 + j * 13) % 11 === 0 ? -1 : 0) });
      p.el(21.5, 17.8, 3.5, 2.8, "pedra2", { brilho: 1 }); p.el(14, 16.8, 3, 2.4, "pedra", { brilho: 1 }); p.el(18, 15.8, 2.4, 2, "pedra", { brilho: 1 });
      p.el(17.5, 17.2, 4, 1.2, "musgo", { semLinha: 1, padrao: (u, v, i) => (i % 2 ? 1 : 0) });
      if (p.detalhe) { p.traco([[22, 21], [23.5, 24], [22.5, 26]], 0.4, "escuro", 0); p.traco([[9, 24], [10.5, 26]], 0.4, "escuro", 0); }
      p.el(11, 30.3, 2.6, 1.6, "pedra2");
      p.poli([[9, 20.5], [14, 20], [19.5, 20.5], [19.5, 21.8], [9, 21.8]], "pedra2", { luz: 0.3 });
      p.olho(11.5, 23.3, 1.6, { iris: "#5a3a1a" }); p.olho(17, 23.3, 1.4, { iris: "#5a3a1a" });
      if (p.detalhe) p.traco([[12.5, 27], [15, 27.3]], 0.4, "escuro", 0);
    },
  },
  rochedao: {
    mats: (c) => ({ corpo: c, pedra: misturar(c, "#c8beb0", 0.3), cristal: ["#ffb84a", "luz"], musgo: "#5a9a40", olhoLuz: "#ffd06a" }),
    desenhar(p, f) {
      p.tubo([[24, 24], [25, 30]], 3, 2.8, "corpo");
      p.poli([[15.5, 12.5], [17, 4.5], [19.5, 11.5]], "cristal", { tom: f ? 3 : 2 }); p.poli([[20, 11.5], [22.8, 6], [23.3, 12.5]], "cristal", { tom: f ? 2 : 3 });
      p.poli([[24, 14], [26.5, 10], [26.5, 15]], "cristal", { tom: 2 });
      p.el(18, 19.5, 11, 8, "corpo", { brilho: 1 });
      for (const [x, y, a, b] of [[13, 16, 5, 4], [20, 14.5, 6, 4.5], [25.5, 18.5, 4.5, 4], [18, 22, 5, 3.5]]) p.el(x, y, a, b, "pedra", { brilho: 1 });
      p.el(16, 12.5, 3, 0.9, "musgo", { semLinha: 1 }); p.el(25, 15, 2, 0.8, "musgo", { semLinha: 1 });
      p.tubo([[17, 24], [17.5, 30]], 2.6, 2.6, "corpo");
      p.el(9, 23.5, 4.2, 5.8, "corpo", { brilho: 1 }); p.el(8.5, 29, 4, 2.4, "pedra", { brilho: 1 });
      p.el(6.5, 16.5, 4.5, 4, "corpo", { brilho: 1 });
      p.poli([[2, 14], [7, 13], [10.5, 14.5], [10, 16], [2.5, 15.6]], "pedra", { luz: 0.2 });
      p.olho(4.5, 17, 1.5, { esclera: "escura", glow: "#ffd06a", iris: "#ffd06a", bravo: 1 });
      p.traco([[2.5, 19.5], [6.5, 19.8]], 0.5, "pedra", 0);
    },
  },
  areiao: {
    mats: (c) => ({ corpo: c, casco: misturar(c, "#6a4a20", 0.35), rosa: "#e8a090", garra: "#f4ead4", escuro: "#3a2410" }),
    desenhar(p) {
      p.tubo([[24, 26], [28.5, 26], [31, 23]], 1.6, 0.6, "casco", { padrao: (u) => (Math.floor(u) % 2 ? -1 : 0) });
      p.el(22, 28.5, 3, 2.6, "corpo");
      p.poli([[11, 17.5], [12.5, 10.5], [14.5, 17.5]], "corpo"); p.poli([[12, 16.5], [12.6, 12.5], [13.6, 16.5]], "rosa", { semLinha: 1 });
      p.el(16, 26, 6.8, 3.2, "corpo");
      p.el(18, 22, 8.5, 6, "casco", { brilho: 1, padrao: (u) => (Math.floor(u * 0.75) % 2 ? -1 : 0) });
      if (p.detalhe) for (const x of [14, 18, 22]) p.traco([[x - 0.5, 16.5], [x, 27]], 0.35, "escuro", 1);
      p.el(12.5, 29.6, 2, 1.6, "corpo"); p.el(16.5, 29.8, 2, 1.4, "corpo");
      if (p.detalhe) for (const x of [11, 12, 15, 16]) p.traco([[x, 30.8], [x - 0.8, 31.3]], 0.3, "garra", 3);
      p.el(9, 21.3, 4.6, 4, "corpo", { brilho: 1 });
      p.poli([[6, 20.5], [1.5, 23.2], [6.5, 24.2]], "corpo");
      p.el(1.6, 23, 0.8, 0.7, "escuro", { garantir: 1 });
      p.poli([[7.5, 18.5], [6.5, 10], [11, 16.8]], "corpo"); p.poli([[8, 17], [7.3, 12.2], [10, 16.4]], "rosa", { semLinha: 1 });
      p.olho(7.5, 20.6, 1.5, { iris: "#4a2a10" });
    },
  },
  duneon: {
    mats: (c) => ({ corpo: c, vela: misturar(c, "#e05a20", 0.35), ferrao: "#3a2010", barriga: creme(c, 0.5), escuro: "#3a2410" }),
    desenhar(p, f) {
      const g = f ? 0.6 : 0;
      p.tubo([[24, 25], [29, 22], [30.5, 15.5], [27.5 + g, 11]], 2.2, 1, "corpo", { padrao: (u, v) => (Math.floor(v * 0.8) % 2 ? -1 : 0) });
      p.poli([[27.5 + g, 11.5], [25 + g, 9.5], [28 + g, 7.2], [29 + g, 10]], "ferrao", { luz: 0.3 });
      p.tubo([[22, 25], [24.5, 28], [23.5, 30.5]], 2, 1.6, "corpo");
      p.poli([[10.5, 19.5], [12.5, 11], [15.5, 15.5], [18.5, 9.5], [21.5, 15], [24, 19.5]], "vela");
      if (p.detalhe) for (const [a, b] of [[12.5, 11], [18.5, 9.5]]) p.traco([[a, b + 1], [a + 0.3, 19.5]], 0.4, "escuro", 1);
      p.el(17, 23, 9.5, 5.5, "corpo", { brilho: 1, padrao: (u, v, i, j) => ((i * 5 + j * 3) % 9 === 0 ? -1 : 0) });
      p.el(14.5, 26.5, 6.5, 2.2, "barriga", { semLinha: 1 });
      p.tubo([[11, 25], [9.5, 28], [10.5, 30.5]], 1.9, 1.5, "corpo");
      p.el(7, 21, 5, 3.8, "corpo", { brilho: 1 });
      p.poli([[3.5, 19.5], [0.2, 21.8], [4, 23.5]], "corpo");
      p.poli([[7, 17.6], [8.5, 14], [9.5, 17.8]], "ferrao");
      p.olho(5.5, 20, 1.5, { bravo: 1, iris: "#ffcc33" });
      p.traco([[1.5, 22.2], [6, 22.6]], 0.4, "escuro", 0);
    },
  },
  flocudo: {
    mats: (c) => ({ corpo: c, gelo: ["#9ae8ff", "luz"], pata: misturar(c, "#5aa0d0", 0.4), bochecha: "#a8d0ff", escuro: "#1a3a6a", neve: ["#ffffff", "plano", 1] }),
    desenhar(p, f) {
      p.poli([[19, 16], [20.5, 10.5], [22.5, 15.5]], "gelo", { tom: 3 });
      p.el(20, 30.2, 2.3, 1.3, "pata");
      p.el(16, 23, 9, 8, "corpo", { felpudo: 0.07, tufos: 14, brilho: 1 });
      p.poli([[10.5, 16.5], [9.8, 10.5], [13.2, 15.4]], "gelo", { tom: 3 });
      p.el(11.5, 30.3, 2.3, 1.3, "pata");
      if (p.detalhe) { p.traco([[13.5, 15.5], [16.5, 18.5]], 0.4, "gelo", 3); p.traco([[16.5, 15.5], [13.5, 18.5]], 0.4, "gelo", 3); p.traco([[15, 15], [15, 19]], 0.4, "gelo", 3); }
      p.olho(12, 23, 1.8, { iris: "#2a5a9a" }); p.olho(17.5, 23, 1.5, { iris: "#2a5a9a" });
      p.el(9.5, 26, 1.3, 0.8, "bochecha", { tom: 2, semLinha: 1 });
      if (p.detalhe) p.traco([[13, 26.5], [14.3, 27]], 0.4, "escuro", 0);
      if (p.detalhe) for (const [x, y] of f ? [[5, 12], [27, 16], [25, 8]] : [[6, 15], [28, 12], [23, 10]]) p.ponto(x, y, "neve");
    },
  },
  nevasco: {
    mats: (c) => ({ corpo: c, pelo: "#f2fbff", gelo: ["#bff4ff", "luz"], escuro: "#1a3050" }),
    desenhar(p, f) {
      p.el(27, 21.5, 4, 3, "pelo", { felpudo: 0.15, tufos: 9 });
      p.tubo([[24, 23], [25, 30]], 2.8, 2.6, "corpo");
      for (const pts of [[[18, 15], [19.5, 8.5], [21.5, 15]], [[22, 15.5], [24, 10], [25.2, 16.5]]]) p.poli(pts, "gelo", { tom: f ? 3 : 2 });
      p.tubo([[11, 12.5], [13, 8.5], [15.5, 7.5]], 1, 0.4, "gelo");
      p.el(18, 20, 10, 7, "corpo", { felpudo: 0.06, tufos: 16, brilho: 1 });
      p.el(12, 16.5, 6.5, 6, "pelo", { felpudo: 0.14, tufos: 11, brilho: 1 });
      p.tubo([[17, 24], [17.5, 30]], 2.6, 2.6, "corpo");
      p.tubo([[10.5, 22], [10, 29.5]], 3, 2.8, "corpo");
      for (const x of [7.5, 9.5, 11.5]) p.poli([[x, 29.5], [x + 0.5, 31.6], [x + 1.2, 29.5]], "gelo", { tom: 3, semLinha: 1 });
      p.el(7.5, 16, 4.8, 4.2, "corpo", { brilho: 1 });
      p.el(4, 18, 3, 2.2, "pelo");
      p.el(1.4, 17.3, 0.9, 0.8, "escuro", { garantir: 1 });
      p.tubo([[8.5, 12.5], [10, 8], [12.5, 6.5]], 1.1, 0.4, "gelo", { brilho: 1 });
      p.olho(6, 15, 1.5, { bravo: 1, iris: "#2ad0ff" });
      if (p.detalhe) p.traco([[2, 19.5], [5.5, 20]], 0.4, "escuro", 0);
    },
  },
  lavareco: {
    mats: (c) => ({ corpo: c, crosta: "#3a2a28", lava2: ["#ffd04a", "luz"], escuro: "#4a1008", ...CHAMAS }),
    desenhar(p, f) {
      p.tubo([[22, 27], [27, 27.5], [30.5, 24.5], [31, 20.5]], 2.2, 0.8, "corpo", { brilho: 1 });
      p.el(21, 29.5, 2.4, 1.5, "corpo");
      p.chama(18.5, 21.5, 1.7, 4.5, f);
      p.el(16, 25.5, 8.5, 4.5, "corpo", { brilho: 1 });
      for (const [x, y, a, b] of [[14, 22.3, 2.5, 1.4], [20, 22.5, 3, 1.5], [23.5, 25, 2, 1.3], [10.5, 24.5, 1.6, 1]]) p.el(x, y, a, b, "crosta", { luz: 0.2 });
      p.el(11, 29.6, 2.4, 1.5, "corpo");
      p.el(8, 23.5, 5.2, 3.8, "corpo", { brilho: 1 });
      p.traco([[3.5, 25], [8, 25.6]], 0.4, "escuro", 0);
      p.el(15, f ? 30.6 : 29.8, 0.6, 0.9, "lava2", { tom: 3, semLinha: 1, garantir: 1 });
      p.olho(6.3, 21.8, 1.6, { iris: "#ffcc22" }); p.olho(9.8, 21.4, 1.3, { iris: "#ffcc22" });
    },
  },
  vulcanor: {
    mats: (c) => ({ corpo: c, casco: "#4a3430", lava: ["#ff6a1a", "luz"], lava2: ["#ffd04a", "luz"], escuro: "#2a1410", ...CHAMAS }),
    desenhar(p, f) {
      p.tubo([[26, 25], [24.8, 30.5]], 2.2, 2.2, "corpo");
      p.tubo([[28, 26], [31, 27.5]], 1.4, 0.6, "corpo");
      p.chama(18, 7, 2.4, 6, f);
      p.poli([[7.5, 23], [12.5, 11], [15.8, 7.3], [20.3, 7.3], [23.5, 11], [29, 23]], "casco", { luz: 0.1, padrao: (u, v) => (Math.sin(u * 1.3 + v * 0.7) > 0.86 ? -1 : 0) });
      p.el(18, 7.4, 2.5, 0.9, "lava2", { tom: 3, semLinha: 1 });
      const t = f ? 3 : 2;
      p.traco([[16.5, 8], [14.5, 12], [15, 16], [13, 20]], 0.9, "lava", t); p.traco([[19.5, 8], [21.5, 13], [21, 17.5]], 0.9, "lava", t);
      p.el(18, 23.8, 10.5, 2.6, "casco", { luz: -0.2 });
      p.tubo([[11, 24], [10.5, 30.5]], 2.4, 2.4, "corpo");
      p.tubo([[22, 24.5], [22.5, 30.5]], 2.4, 2.4, "corpo");
      for (const x of [8.5, 20.5]) p.el(x + 2, 30.6, 2.6, 0.9, "escuro");
      p.tubo([[9, 23], [6, 21.5]], 2, 2, "corpo");
      p.el(4.5, 21, 3.8, 3.2, "corpo", { brilho: 1 });
      p.poli([[2, 20.5], [-0.5, 22.3], [2.5, 23.4]], "escuro");
      p.olho(4, 20, 1.3, { bravo: 1, iris: "#ffcc22" });
    },
  },
  escorpiao: {
    mats: (c) => ({ corpo: c, casca: misturar(c, "#4a2410", 0.45), barriga: creme(c, 0.35), ferrao: "#2a1418", veneno: ["#9aff4a", "luz"], escuro: "#2a1410" }),
    desenhar(p, f) {
      const seg = (u, v) => (Math.floor((u + v) * 0.55) % 2 ? -1 : 0);
      // patinhas de trás (do outro lado do corpo)
      for (const x of [14, 18, 22]) p.traco([[x, 26], [x + 2, 28.5], [x + 3.5, 31]], 1, "casca", 1);
      // rabo segmentado subindo por cima das costas e o ferrão apontando para a frente
      const z = f ? 0.6 : 0;
      p.tubo([[25, 25], [29.5, 22], [30.5, 16], [28, 11], [23, 8.5 + z]], 2.6, 1.6, "corpo", { brilho: 1, padrao: (u, v) => (Math.floor(Math.hypot(u - 26, v - 17) * 0.9) % 2 ? -1 : 0) });
      p.el(21.5, 8.6 + z, 2.6, 2.2, "casca", { brilho: 1 });
      p.poli([[20, 8 + z], [16.5, 9.8 + z], [19.8, 10.4 + z]], "ferrao", { luz: 0.3 });
      p.el(17, 9.8 + z, 0.7, 0.7, "veneno", { tom: f ? 4 : 3, semLinha: 1, garantir: 1 });
      // corpo achatado
      p.el(18, 25, 9.5, 4.6, "corpo", { brilho: 1, padrao: seg });
      p.el(17, 27.6, 7, 1.6, "barriga", { semLinha: 1 });
      for (const x of [12, 16, 20, 24]) p.traco([[x, 27], [x - 2, 29], [x - 2.5, 31]], 1.1, "casca", 2);
      // pinças
      for (const [y, s] of [[22, 1], [26.5, -1]]) {
        p.tubo([[11, y + 0.5], [6.5, y - 0.5 * s], [4, y - 1.5 * s]], 1.4, 1.2, "corpo");
        p.el(3, y - 2 * s, 2.8, 2, "casca", { brilho: 1, ang: -0.3 * s });
        p.poli([[1, y - 2.4 * s], [-1.2, y - 3.6 * s], [0.2, y - 1.6 * s]], "casca");
        p.poli([[1, y - 1.2 * s], [-1, y - 0.6 * s], [1.6, y - 0.4 * s]], "casca");
      }
      p.el(10, 24, 3.6, 3, "corpo", { brilho: 1 });
      p.olho(9, 22.6, 1.1, { iris: "#ff3a2a", bravo: 1 }); p.olho(11.6, 22.4, 0.9, { iris: "#ff3a2a", bravo: 1 });
    },
  },
};

export { MOLDES }; // (a capa redesenha as mesmas formas em 2D: ferramentas/capa)
function moldeGenerico(c) { // espécie sem molde: bolinha simples, para não quebrar
  return { mats: () => ({ corpo: c, barriga: creme(c) }), desenhar(p) { p.el(16, 23, 9, 8, "corpo", { brilho: 1 }); p.el(14, 26, 5, 3.5, "barriga", { semLinha: 1 }); p.olho(12, 22, 1.8); p.olho(18, 22, 1.5); } };
}

const ESCALA = { 1: 0.8, 2: 0.92, 3: 1 };
const cache = new Map();

// Canvas S×S com a criatura (1 pixel da arte = 1 pixel do canvas), olhando para a esquerda.
export function spriteCriatura(especie, info, S, quadro = 0) {
  const chave = `${especie}|${S}|${quadro}`;
  if (cache.has(chave)) return cache.get(chave);
  const molde = MOLDES[especie] || moldeGenerico(info.cor);
  const p = new Pintor(S, ESCALA[info.estagio || 1] || 1, molde.mats(info.cor), PELE[especie]);
  molde.desenhar(p, quadro);
  if (p.fino) EXTRAS[especie]?.(p, quadro);
  const c = p.imagem();
  cache.set(chave, c);
  return c;
}

// Desenha a criatura ampliada num canvas qualquer (batalha, menus, bolsa).
// op.espelho: olha para a direita; op.quadro: 0/1 da animação; op.sobe: px de "respiração".
export function desenharCriatura(canvas, especie, info, op = {}) {
  const ctx = canvas.getContext("2d");
  const escala = Math.max(1, Math.round(canvas.width / 84));
  const S = Math.floor(canvas.width / escala);
  const spr = spriteCriatura(especie, info, S, op.quadro || 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  const off = Math.floor((canvas.width - S * escala) / 2);
  if (op.espelho) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(spr, off, off + (op.sobe || 0) * escala, S * escala, S * escala);
  ctx.restore();
}
