// Acabamento das criaturas nos desenhos grandes (batalha, ficha, bolsa e mapa). A forma de cada uma continua nos moldes
// do sprites.js; aqui entram a luz em 8 tons, a textura de cada material (pelo, escama, rocha, gelo, folha...),
// a sombra que uma parte faz na outra, o brilho do fogo e da lava em volta, chamas e olhos mais trabalhados.
export const LUM = [-0.3, 0.12, 0.5, 0.82, 1.02]; // os 5 tons dos moldes na régua de luz daqui

const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function celulas(u, v, tam) { // pedaços irregulares: [distância da borda, sorte do pedaço, posição dentro dele]
  const x = u / tam, y = v / tam, cx = Math.floor(x), cy = Math.floor(y);
  let a = 9, b = 9, s = 0, dx = 0, dy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const px = cx + i + 0.15 + h2(cx + i, cy + j) * 0.7, py = cy + j + 0.15 + h2(cx + i + 71, cy + j) * 0.7, d = Math.hypot(x - px, y - py);
    if (d < a) { b = a; a = d; s = h2(cx + i, cy + j + 37); dx = x - px; dy = y - py; } else if (d < b) b = d;
  }
  return [b - a, s, dx, dy];
}
// quanto cada textura clareia ou escurece aquele ponto (u, v: lugar no desenho; d: a luz que já tinha)
const TEXTURAS = {
  pelo(u, v, d) { // tufos compridos caindo para trás: claros na raiz, escuros na ponta
    const [b, q, dx] = celulas((u * 0.88 + v * 0.47) / 2.5, (v * 0.88 - u * 0.47) / 0.95, 1);
    return ((b < 0.12 ? -0.17 : 0) + (dx > 0.22 ? -0.13 : dx < -0.2 ? 0.1 : 0) + (q - 0.5) * 0.12) * (d > 0.85 ? 0.55 : 1);
  },
  escama(u, v, d) {
    const t = 1.8, h = 1.25, l = Math.floor(v / h), x = u / t + (l & 1) * 0.5, dx = x - Math.floor(x) - 0.5, dy = v / h - l, r = Math.hypot(dx * 1.75, dy * 0.92), f = d > 0.8 ? 0.5 : 1; // na luz elas quase somem
    return (r > 0.88 ? -0.2 : dy < 0.45 && dx < 0 ? 0.1 : 0) * f + (h2(Math.floor(x), l) - 0.5) * 0.08;
  },
  pedra(u, v) {
    const [b, s, dx, dy] = celulas(u, v, 3.4);
    return b < 0.09 ? -0.34 : (s - 0.5) * 0.24 - (dx + dy) * 0.16 + (h2(Math.floor(u * 2.4), Math.floor(v * 2.4)) > 0.9 ? -0.12 : 0);
  },
  placa(u, v) { const q = (((u * 0.9 + v * 0.35) / 1.9) % 1 + 1) % 1; return q < 0.16 ? -0.24 : q < 0.36 ? 0.14 : 0; },
  gelo(u, v) { const q = (((u * 0.8 + v * 0.45) / 2.1) % 1 + 1) % 1; return q < 0.2 ? 0.3 : q < 0.32 ? -0.14 : q > 0.72 ? 0.08 : 0; },
  raio(u, v) { const q = (((u * 0.55 - v * 0.75) / 1.25) % 1 + 1) % 1; return q < 0.24 ? -0.2 : q > 0.76 ? 0.12 : 0; },
  madeira(u, v) { const q = Math.sin(u * 3.1 + Math.sin(v * 0.7 + u * 0.3) * 1.7); return q > 0.72 ? -0.24 : q < -0.7 ? 0.12 : 0; },
  folhagem(u, v) { const [b, s, dx, dy] = celulas(u, v, 1.55); return b < 0.13 ? -0.26 : (s - 0.5) * 0.16 - (dx + dy) * 0.32; },
  areia(u, v) { const n = h2(Math.floor(u * 2.1), Math.floor(v * 2.1)); return n > 0.88 ? 0.16 : n < 0.12 ? -0.15 : 0; },
  liso(u, v, d) { const q = Math.sin(u * 1.1 + Math.sin(v * 0.9) * 1.3); return d < 0.55 && q > 0.86 ? 0.13 : 0; },
};
// a "pele" de cada parte de cada criatura (o que não está aqui fica liso)
export const PELE = {
  ratilho: { corpo: "pelo", barriga: "pelo" }, ratazor: { corpo: "pelo", barriga: "pelo", escuro: "pelo" },
  brotinho: { corpo: "areia", raiz: "madeira" }, folhagudo: { corpo: "escama", escuro: "escama" }, cactorr: { corpo: "areia", escuro: "areia" },
  arvoredo: { corpo: "folhagem", folha2: "folhagem", musgo: "folhagem", casca: "madeira" },
  brasito: { corpo: "pelo", barriga: "pelo" }, fornalhao: { corpo: "escama", placa: "pedra" }, magmordo: { corpo: "pedra", crosta: "pedra" }, cinzarion: { corpo: "pelo", cinza: "pelo", barriga: "pelo" },
  gotalim: { corpo: "liso", barriga: "liso", barbatana: "raio" }, marolha: { corpo: "liso", barriga: "liso", barbatana: "raio" },
  glacimar: { corpo: "escama", cristal: "gelo" }, abissauro: { corpo: "escama", nadadeira: "raio" },
  faiscol: { corpo: "pelo", barriga: "pelo", listra: "pelo" }, voltaurus: { corpo: "pelo", crina: "pelo", focinho: "areia" },
  pedrisco: { corpo: "pedra", pedra: "pedra", pedra2: "pedra", musgo: "folhagem" }, rochedao: { corpo: "pedra", pedra: "pedra", musgo: "folhagem", cristal: "gelo" },
  areiao: { corpo: "pelo", casco: "placa" }, duneon: { corpo: "escama", vela: "raio", barriga: "placa" },
  flocudo: { corpo: "pelo", gelo: "gelo" }, nevasco: { corpo: "pelo", pelo: "pelo", gelo: "gelo" },
  lavareco: { corpo: "escama", crosta: "pedra" }, vulcanor: { corpo: "escama", casco: "pedra" }, escorpiao: { casca: "areia" },
};

export function acabamento({ rgb, mix, clr, hex }) {
  return {
    porFino(k, u, v, n, nome, m0, id, op, i, j) {
      let m = m0, d;
      if (op.tom !== undefined) d = LUM[op.tom];
      else {
        const z = Math.sqrt(Math.max(0, 1 - n.nx * n.nx - n.ny * n.ny));
        d = -0.42 * n.nx - 0.6 * n.ny + 0.68 * z + (op.luz || 0);
        if (n.nx * 0.55 + n.ny * 0.6 > 0.74) d += 0.17; // luz que volta do chão, na borda de baixo
        const t = TEXTURAS[this.pele[nome]];
        if (t) d += t(u, v, d); else d += (i + j) & 1 ? 0.03 : -0.03;
        if (!op.brilho) d = Math.min(d, 0.93);
      }
      if (op.padrao) { const p = op.padrao(u, v, i, j); if (typeof p === "number") d += p * 0.3; else if (p) m = this.idx[p]; }
      this.mat[k] = m; this.lum[k] = d; this.parte[k] = id;
    },
    // onde uma parte passa na frente da outra: linha fina na da frente e sombra macia na de trás
    entrePartes(borda, id) {
      const S = this.S, R = Math.max(2, Math.round(this.k * 1.1)), feito = new Map();
      for (const k of borda) {
        const i = k % S, j = (k - i) / S;
        this.lum[k] = Math.min(this.lum[k] - 0.3, 0.3);
        for (let b = -1; b <= R; b++) for (let a = -1; a <= R; a++) { // a luz vem do alto à esquerda: a sombra cai para o outro lado
          const x = i + a, y = j + b, d = Math.hypot(a, b);
          if (d > R || x < 0 || y < 0 || x >= S || y >= S) continue;
          const q = y * S + x;
          if (this.parte[q] === id || this.parte[q] < 0 || this.mat[q] < 0 || this.tipos[this.mat[q]] !== undefined && this.tipos[this.mat[q]] !== null) continue;
          feito.set(q, Math.max(feito.get(q) || 0, 0.34 * (1 - d / (R + 1))));
        }
      }
      for (const [q, f] of feito) this.lum[q] -= f;
    },
    // labareda com línguas dos lados, miolo claro e fagulhas soltas
    chamaFina(x, yb, w, h, f) {
      const s = f ? 1 : -1, c = [this.idx.chama0, this.idx.chama1, this.idx.chama2];
      this.forma(x - w * 1.8, yb - h * 1.25, x + w * 1.8, yb + w * 0.7, (u, v) => {
        const q = (yb - v) / h;
        if (q > 1.02) return null;
        const meio = x + s * w * 0.42 * Math.sin(q * 3.4) * Math.max(0, q);
        const corpo = q < 0 ? w * Math.sqrt(Math.max(0, 1 + (q * h) / (w * 0.7))) : w * (1.06 - q ** 1.35) * (1 + 0.2 * Math.sin(q * 11 + s * 1.4 + (u > meio ? 2 : 0)));
        const lado = Math.abs(u - meio);
        if (lado > corpo) return null;
        return { nx: lado / (corpo || 1), ny: Math.max(0, q) };
      }, "chama0", { semLinha: true, tom: 2 });
      const S = this.S, id = this.nParte - 1; // cor pela distância do miolo
      for (let k = 0; k < S * S; k++) if (this.parte[k] === id) {
        const i = k % S, j = (k - i) / S, q = (yb - this.uy(j + 0.5)) / h, meio = x + s * w * 0.42 * Math.sin(q * 3.4) * Math.max(0, q), corpo = q < 0 ? w * 0.9 : w * (1.06 - q ** 1.35);
        const r = Math.abs(this.ux(i + 0.5) - meio) / (corpo || 1) + Math.max(0, q) * 0.62;
        this.mat[k] = c[r < 0.48 ? 2 : r < 0.92 ? 1 : 0]; this.lum[k] = r < 0.26 ? 1.02 : r < 0.48 ? 0.6 : r < 0.68 ? 0.8 : r < 0.92 ? 0.45 : r < 1.15 ? 0.55 : 0.2;
      }
      for (const [a, b] of f ? [[-0.9, 1.02], [0.7, 0.86]] : [[0.8, 1.08], [-0.6, 0.9]]) this.ponto(x + a * w, yb - b * h, "chama1", 3);
      return this;
    },
    olhoFino(x, y, r, op) {
      const ci = this.px(x), cj = this.py(y), rp = Math.max(1.7, r * 1.2 * this.k), ry = rp * 1.18, escuro = op.esclera === "escura", iris = rgb(op.iris || "#3a2414");
      for (let j = Math.floor(cj - ry - 2); j <= cj + ry + 1; j++) for (let i = Math.floor(ci - rp - 2); i <= ci + rp + 1; i++) {
        const du = (i + 0.5 - ci) / rp, dv = (j + 0.5 - cj) / ry, q = du * du + dv * dv, corte = op.bravo ? -0.3 - du * 0.55 : -2; // pálpebra inclinada = bravo
        const fora = Math.hypot(du * rp / (rp + 1), dv * ry / (ry + 1));
        if (fora > 1) continue;
        if (q > 1 || dv < corte) { if (dv < 0.35 && dv > corte - 1.3 / ry * 1.6) this.pix(i, j, "#120a14"); continue; } // contorno e cílio
        const manso = !op.bravo && !op.glow && !escuro, di = Math.hypot(du + (manso ? 0.06 : 0.16), (dv - 0.04) * 1.05) * (manso ? 0.74 : 1); // os mansos têm a íris grande e brilhante
        let c;
        if (op.glow) c = di < 0.34 ? "#fffbe6" : hex(clr(rgb(op.glow), di < 0.62 ? 0.35 : 0));
        else if (di < (manso ? 0.3 : 0.36)) c = "#0c0610";
        else if (di < 0.76) c = hex(dv > 0.25 ? clr(iris, manso ? 0.62 : 0.5) : dv > -0.05 ? clr(iris, manso ? 0.36 : 0.2) : di > 0.64 ? mix(iris, [8, 4, 14], 0.55) : mix(iris, [8, 4, 14], 0.2));
        else if (manso && du < 0.4) c = hex(mix(iris, [8, 4, 14], 0.5));
        else c = escuro ? "#1c1014" : dv < Math.max(corte + 0.4, -0.4) ? "#b4bcd8" : dv > 0.55 ? "#d4dcf0" : "#fbf9ff";
        this.pix(i, j, c);
      }
      if (!op.glow && rp > 1.9) {
        const n = rp > 3.6 ? 2 : 1, hi = Math.round(ci - rp * 0.5), hj = Math.round(cj - ry * (op.bravo ? 0.18 : 0.5));
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) this.pix(hi + a, hj + b, "#ffffff");
        if (n > 1) this.pix(Math.round(ci + rp * 0.12), Math.round(cj + ry * 0.36), "#eaf4ff");
      }
      return this;
    },
    imagemFina() {
      const S = this.S, c = document.createElement("canvas"), LIM = [-0.16, 0.06, 0.26, 0.46, 0.66, 0.82, 0.96];
      c.width = c.height = S;
      const g = c.getContext("2d"), img = g.createImageData(S, S), d = img.data, tons = this.cores.map((r) => { // 8 tons a partir dos 5 de cada cor
        return [r[0], mix(r[0], r[1], 0.6), r[1], mix(r[1], r[2], 0.55), r[2], mix(r[2], r[3], 0.6), r[3], r[4]];
      });
      const luz = (q) => q >= 0 && this.tipos[q] === "luz", R = Math.max(2, Math.round(this.k * 1.3)), temLuz = this.mat.some((q) => luz(q) && !this.soltos.has(q));
      const viz = [[0, 1], [1, 0], [-1, 0], [0, -1]];
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const k = j * S + i, m = this.mat[k], o = k * 4;
        let cor = null;
        if (m >= 0) {
          let l = this.lum[k] + (((i & 1) ^ (j & 1)) ? 0.025 : -0.025), t = 0;
          for (const lim of LIM) if (l > lim) t++;
          cor = tons[m][t];
          if (temLuz && !luz(m) && this.tipos[m] !== "plano") { // fogo, lava e cristal aceso clareiam o que está em volta
            let f = 0, q0 = -1;
            for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
              const x = i + a, y = j + b;
              if (x < 0 || y < 0 || x >= S || y >= S) continue;
              const q = this.mat[y * S + x];
              if (luz(q) && !this.soltos.has(q)) { const p = 1 - Math.hypot(a, b) / (R + 1); if (p > f) { f = p; q0 = q; } }
            }
            if (f > 0) cor = mix(cor, this.cores[q0][3], Math.round(f * 3) / 3 * 0.42);
          }
        } else for (const [a, b] of viz) { // contorno: mais fechado embaixo, mais leve onde bate a luz
          const x = i + a, y = j + b;
          if (x < 0 || y < 0 || x >= S || y >= S) continue;
          const q = this.mat[y * S + x];
          if (q >= 0 && !this.soltos.has(q)) { cor = rgb(this.contornos[q]); if (b === 1 || a === 1) cor = mix(cor, this.cores[q][1], 0.28); break; }
        }
        if (cor) { d[o] = cor[0]; d[o + 1] = cor[1]; d[o + 2] = cor[2]; d[o + 3] = 255; }
      }
      g.putImageData(img, 0, 0);
      return c;
    },
  };
}

// ---------- detalhes próprios de cada criatura (garras, narinas, bigodes, rachaduras, flores...) ----------
const garras = (p, xs, y, mat, l = 0.9) => { for (const x of xs) p.poli([[x - 0.45, y - 0.9], [x - l * 0.75, y + 0.45], [x + 0.35, y - 0.35]], mat, { tom: 3, semLinha: true }); };
const dedos = (p, xs, y, mat) => { for (const x of xs) p.traco([[x, y - 0.7], [x - 0.2, y + 0.5]], 0.3, mat, 0); };
const bigodes = (p, x, y) => { // fiozinhos soltos, sem contorno, saindo da bochecha para trás
  if (p.idx.bigode === undefined) { p.novoMat("bigode", "#fff6e4", "plano"); p.soltos.add(p.idx.bigode); }
  for (const [a, b] of [[4.4, -0.3], [4.6, 1.2], [3.8, 2.5]]) p.traco([[x, y], [x + a * 0.5, y + b * 0.35], [x + a, y + b]], 0.2, "bigode", 2);
};
const brilho = (p, x, y, mat, a = 1.1) => p.traco([[x - a, y + a * 0.35], [x + a, y - a * 0.35]], 0.55, mat, 4);
const tufo = (p, x, y, mat, l = 1.6, tom = 3) => { for (const [a, b] of [[-0.7, 0.9], [0.1, 1.25], [0.9, 1]]) p.traco([[x + a * 0.5, y], [x + a, y + l * b]], 0.42, mat, tom); };
export const EXTRAS = {
  ratilho(p) { bigodes(p, 4.6, 22, "barriga"); dedos(p, [11.6, 12.8, 15.7, 17], 30, "rosa"); tufo(p, 11.6, 23.6, "barriga", 1.5); brilho(p, 2.1, 20.6, "rosa", 0.4); p.traco([[9.4, 12.4], [10.6, 11.2]], 0.35, "barriga", 3); p.traco([[4.6, 23.2], [6.4, 23.6]], 0.3, "corpo", 0); },
  ratazor(p) { bigodes(p, 3.6, 19.6, "barriga"); garras(p, [10.2, 11.6, 13], 30.6, "dente"); garras(p, [21.6, 23, 24.4], 30.6, "dente"); tufo(p, 12.6, 20.6, "barriga", 2); p.traco([[1.6, 21], [7.8, 21]], 0.35, "escuro", 0); for (const [a, b] of [[19, 20], [20.2, 20.6], [21.4, 21.2]]) p.traco([[a, b], [a + 1.2, b + 2.4]], 0.35, "rosa", 1); },
  brotinho(p, f) { for (const [x, y] of [[20.5, 20.5], [21.8, 24], [19.6, 27.4]]) p.el(x, y, 0.75, 0.6, "barriga", { semLinha: 1, tom: 3 }); brilho(p, 12.6, 18.9, "barriga", 1.2); p.traco([[17.2, 16], [18.6, 15.2]], 0.35, "caule", 3); p.el(18.2, 11.4, 0.9, 0.7, "folha", { brilho: 1 }); p.traco([[10, 31], [8.8, 31.4]], 0.4, "raiz", 1); p.traco([[21, 31], [22.6, 31.4]], 0.4, "raiz", 1); p.el(19.6, 25.8, 0.9, 0.55, "bochecha", { tom: 2, semLinha: 1 }); if (f) p.ponto(12, 6.4, "barriga", 4); },
  folhagudo(p) { garras(p, [8.6, 9.6], 24.4, "barriga", 0.7); garras(p, [11.8, 13.2, 14.6], 30.7, "barriga"); garras(p, [18.8, 20.2, 21.6], 30.7, "barriga"); p.ponto(4.3, 12.6, "escuro", 0); for (const [x, y] of [[19.4, 17.6], [20.6, 19.6], [21, 22]]) p.folha([x, y], [x + 2.2, y - 1.5], 1.1, "folha", { nervura: false }); brilho(p, 9.4, 8.4, "barriga"); p.poli([[5.4, 14.2], [5.9, 15.6], [6.5, 14.3]], "barriga", { tom: 4, semLinha: 1 }); },
  cactorr(p) { for (const [x, y] of [[9.2, 13], [9, 17], [9.4, 22], [23, 13], [23.2, 18], [22.6, 23], [2.6, 15], [29.6, 12.6]]) p.traco([[x, y], [x + (x < 16 ? -1.5 : 1.5), y - 0.7]], 0.3, "espinho", 3); for (const [x, y] of [[13.6, 9.4], [19.6, 10], [13, 22], [18.4, 22.8], [15.8, 26.4]]) { p.traco([[x - 0.8, y - 0.7], [x + 0.8, y + 0.7]], 0.28, "espinho", 3); p.traco([[x + 0.8, y - 0.7], [x - 0.8, y + 0.7]], 0.28, "espinho", 3); } p.el(4.6, 11.6, 0.9, 0.8, "flor", { brilho: 1 }); p.traco([[17, 7.2], [17, 7.3]], 0.4, "flor", 4); },
  arvoredo(p, f) { for (const [x, y] of [[13.4, 12.2], [19.4, 8.6], [25, 12.4], [16, 10], [22.6, 7]]) p.folha([x, y], [x - 1.8, y + 1.2], 1.1, "folha2", { nervura: false }); for (const [x, y] of [[11, 13], [22, 12.5], [27, 11.5], [17.5, 8]]) p.ponto(x - 0.2, y - 0.1 + (f ? 0.3 : 0), "olhoLuz", 4); p.el(21, 21, 1.5, 1.9, "casca", { tom: 1 }); p.el(21, 21, 0.75, 1.05, "casca", { tom: 0, semLinha: 1 }); for (const x of [10.6, 15, 24, 27.6]) p.traco([[x, 23.6], [x - 0.3, 27.6]], 0.35, "casca", 0); p.traco([[19, 16.8], [18.4, 19.8]], 0.4, "musgo", 2); p.traco([[23, 16.6], [23.4, 18.8]], 0.4, "musgo", 2); },
  brasito(p) { dedos(p, [11.8, 13, 16, 17.2], 30.1, "escuro"); tufo(p, 12.4, 23, "barriga", 1.8); tufo(p, 13.8, 15, "corpo", -1.8); brilho(p, 2.7, 20.3, "barriga", 0.35); p.traco([[20, 21], [22.6, 22.6]], 0.45, "escuro", 1); p.traco([[21, 20.2], [23.4, 21.8]], 0.45, "escuro", 1); p.poli([[5, 23.3], [5.4, 24.3], [5.9, 23.4]], "chama2", { tom: 4, semLinha: 1 }); },
  fornalhao(p) { garras(p, [9.6, 11, 12.4], 30.9, "barriga"); garras(p, [22.6, 24, 25.4], 30.9, "barriga"); for (const x of [3, 4.8, 6.4]) p.poli([[x, 21.5], [x + 0.45, 23], [x + 0.95, 21.6]], "barriga", { tom: 4, semLinha: 1 }); p.ponto(2.8, 18.6, "placa", 0); for (const pts of [[[14.4, 14.6], [15, 12.4]], [[19.6, 14.2], [20, 12]], [[24.4, 15.4], [25, 13.4]]]) p.traco(pts, 0.4, "brasa", 2); p.traco([[23, 18], [25, 20.4], [24.4, 22.4]], 0.45, "brasa", 2); p.traco([[9.4, 19.4], [11.6, 20.6]], 0.4, "placa", 1); },
  magmordo(p, f) { const l = f ? 4 : 3; for (const pts of [[[9.5, 15], [12.5, 18.5], [11.5, 23]], [[17.5, 13], [18.5, 18], [22, 20], [21, 25]], [[25, 14.5], [27.5, 19]], [[13.5, 21], [16, 26]]]) p.traco(pts, 0.35, "lava2", l); for (const pts of [[[22, 20], [24.4, 21.4]], [[18.5, 18], [16.4, 18.8]], [[8.8, 25], [10.4, 27.4]], [[24, 25.4], [25.4, 27.6]]]) p.traco(pts, 0.4, "lava", 2); p.ponto(1.9, 18.6, "lava", 3); for (const [x, y] of [[13.6, 13.4], [23.6, 13.8], [28, 17]]) p.poli([[x - 1.1, y + 1], [x, y - 1.7], [x + 1.2, y + 1]], "crosta", { luz: 0.25 }); },
  cinzarion(p) { garras(p, [9.6, 10.8, 12], 30.9, "barriga", 0.7); garras(p, [21.6, 22.8, 24], 30.9, "barriga", 0.7); tufo(p, 11.4, 19, "barriga", 2.4); p.traco([[2.2, 18.2], [5.4, 18]], 0.32, "cinza", 0); p.poli([[3.4, 18.1], [3.8, 19.3], [4.3, 18.1]], "barriga", { tom: 4, semLinha: 1 }); p.poli([[9.6, 11.8], [10.5, 7.8], [11.6, 11.4]], "corpo", { semLinha: 1, tom: 1 }); for (const y of [25, 26.8]) p.traco([[10.6, y], [12.8, y - 0.3]], 0.45, "cinza", 1); },
  gotalim(p) { for (const [a, b] of [[25.4, 25.6], [25.6, 27.2], [25.2, 28.8]]) p.traco([[23.2, 27], [a + 1.4, b]], 0.28, "corpo", 0); brilho(p, 13, 17.8, "barriga", 1.5); p.el(20.8, 25.6, 0.7, 0.7, "barriga", { semLinha: 1, tom: 3 }); p.el(22, 23.4, 0.45, 0.45, "barriga", { semLinha: 1, tom: 3 }); p.el(9.4, 25.4, 1, 0.5, "barbatana", { semLinha: 1, tom: 3 }); p.traco([[17.4, 13.6], [19.2, 11.4]], 0.45, "barriga", 4); },
  marolha(p) { bigodes(p, 4.4, 21.6, "barriga"); brilho(p, 15.6, 18.4, "espuma", 1.7); brilho(p, 6.8, 15.2, "espuma", 0.9); for (const [x, y] of [[21, 21.5], [23.2, 23], [20.4, 24], [24.6, 21]]) p.el(x, y, 0.6, 0.5, "barbatana", { semLinha: 1, tom: 3 }); p.traco([[3.4, 22.8], [6.6, 23.1]], 0.35, "escuro", 0); dedos(p, [11.6, 13, 14.4, 20.6, 22, 23.4], 30, "corpo"); },
  glacimar(p) { p.traco([[1.6, 9.8], [5.4, 9.9]], 0.32, "escuro", 0); p.ponto(2.4, 8.6, "escuro", 0); for (const [x, y] of [[9.4, 13], [10.4, 16], [11.8, 18.8]]) p.el(x - 1.4, y, 0.9, 0.7, "barriga", { semLinha: 1, tom: 3 }); for (const pts of [[[17.4, 12.6], [17.8, 17.6]], [[22.9, 14.4], [22.7, 18.6]], [[26.8, 18.6], [26.4, 21.6]]]) p.traco(pts, 0.4, "barriga", 4); for (const x of [10.4, 12, 13.6]) p.traco([[12.8, 28.4], [x, 30.8]], 0.3, "corpo", 3); brilho(p, 15, 19.6, "barriga", 1.5); },
  abissauro(p, f) { garras(p, [8.8, 10.2, 11.6], 30.9, "dente"); garras(p, [22.6, 24, 25.4], 30.9, "dente"); for (const [x, y] of [[14, 19], [18.5, 17], [22.5, 19.5], [25.5, 21.5], [19.5, 22]]) p.el(x, y, 0.35, 0.35, "dente", { semLinha: 1, tom: 4 }); p.traco([[9.4, 14.6], [11.4, 17], [10.8, 19]], 0.4, "luz", f ? 3 : 2); for (const x of [13, 15.6, 18.2]) p.traco([[x, 24], [x + 0.4, 27.4]], 0.32, "corpo", 0); p.traco([[2.4, 16.4], [3, 17]], 0.4, "nadadeira", 0); for (const x of [3.2, 5.4, 7.4]) p.poli([[x, 21.9], [x + 0.5, 20.6], [x + 1, 21.9]], "dente", { tom: 2, semLinha: 1 }); },
  faiscol(p, f) { tufo(p, 11.4, 23, "barriga", 1.9); dedos(p, [11.8, 12.8, 15.4, 16.4], 30, "listra"); p.el(10.8, 22.2, 1, 0.7, "faisca", { semLinha: 1, tom: f ? 4 : 2 }); p.traco([[4, 23.4], [5.4, 24], [6.6, 23.6]], 0.32, "escuro", 0); p.poli([[8.7, 15.8], [8.9, 13.4], [10.3, 15.4]], "barriga", { semLinha: 1, tom: 1 }); bigodes(p, 4.4, 22.2, "barriga"); brilho(p, 28.4, 17.2, "barriga", 0.8); },
  voltaurus(p, f) { for (const pts of [[[18, 15], [20, 18], [18.5, 19], [21, 23]], [[23.5, 15.5], [25.5, 18.5], [24, 19.5], [26, 23]]]) p.traco(pts, 0.3, f ? "faisca" : "faisca2", f ? 3 : 1); tufo(p, 10.6, 17, "crina", 2.8, 2); tufo(p, 13.4, 18, "crina", 2.6, 1); for (const x of [11.4, 16, 25]) p.traco([[x, 29.6], [x, 31.2]], 0.35, "casco", 0); p.traco([[1.8, 21.8], [5.4, 22]], 0.35, "casco", 0); p.traco([[4.4, 9.8], [6.4, 10.4]], 0.3, "casco", 2); p.traco([[2.2, 20.7], [2, 22.4], [3.4, 22.6]], 0.35, "faisca", 2); p.poli([[9.6, 15], [12.4, 13.6], [11.6, 16.2]], "corpo", { luz: 0.1 }); },
  pedrisco(p) { p.traco([[19.8, 25.4], [21.2, 27.8], [20.6, 29.6]], 0.35, "escuro", 0); for (const [x, y] of [[15.6, 16.4], [18.6, 16], [20.4, 17.2]]) p.traco([[x, y], [x - 0.4, y - 1.8]], 0.4, "musgo", 3); p.el(15.2, 14.2, 0.55, 0.55, "pedra", { tom: 4, semLinha: 1 }); brilho(p, 11.2, 18.6, "pedra", 1.3); p.poli([[13.4, 27.2], [13.8, 28.3], [14.4, 27.3]], "pedra", { tom: 4, semLinha: 1 }); },
  rochedao(p, f) { for (const pts of [[[17.1, 6.4], [17, 11.4]], [[22.6, 7.8], [22, 11.8]]]) p.traco(pts, 0.4, "cristal", 4); for (const pts of [[[12, 17], [14, 20], [13, 23]], [[22, 16], [24, 19.4], [23, 23.4]]]) p.traco(pts, 0.4, "cristal", f ? 3 : 1); for (const x of [6.4, 8.2, 10]) p.traco([[x, 27.6], [x - 0.2, 30.6]], 0.45, "corpo", 0); for (const [x, y] of [[15, 13], [17, 13], [25, 15.6]]) p.traco([[x, y], [x + 0.3, y + 2]], 0.4, "musgo", 2); p.traco([[2.6, 14.4], [9, 13.8]], 0.4, "pedra", 4); },
  areiao(p) { for (const [x, y] of [[13, 19], [16, 18], [20, 18], [23.4, 20], [15.6, 22], [19.8, 22], [23.8, 23.6]]) p.el(x, y, 0.75, 0.6, "corpo", { semLinha: 1, tom: 3 }); brilho(p, 15.6, 17.4, "garra", 1.4); bigodes(p, 3.6, 23, "garra"); p.traco([[2.8, 23.9], [5.6, 24.1]], 0.3, "escuro", 0); garras(p, [21, 22.4, 23.8], 31, "garra", 0.8); p.traco([[11.4, 26.8], [21, 27]], 0.4, "escuro", 0); },
  duneon(p) { garras(p, [9.4, 10.6, 11.8], 31, "barriga"); garras(p, [22.4, 23.6, 24.8], 31, "barriga"); for (const x of [2.4, 3.6, 4.8]) p.poli([[x, 22.3], [x + 0.4, 23.5], [x + 0.85, 22.4]], "barriga", { tom: 4, semLinha: 1 }); p.ponto(1.6, 21, "escuro", 0); for (const [x, y] of [[17, 14.6], [21, 14], [14.6, 14.6]]) p.el(x, y, 0.75, 0.6, "barriga", { semLinha: 1, tom: 2 }); brilho(p, 27.4, 8.6, "barriga", 0.6); p.traco([[8, 23.6], [11, 21.6]], 0.4, "escuro", 1); },
  flocudo(p) { for (const [x, y] of [[21.5, 19.5], [22.6, 24.5]]) for (const a of [0, 1.05, 2.1]) p.traco([[x - Math.cos(a) * 1.3, y - Math.sin(a) * 1.3], [x + Math.cos(a) * 1.3, y + Math.sin(a) * 1.3]], 0.26, "gelo", 3); tufo(p, 13.8, 29, "neve", 1, 4); p.el(19.4, 26, 1.1, 0.65, "bochecha", { tom: 2, semLinha: 1 }); dedos(p, [10.8, 12.2, 19.4, 20.8], 30.2, "escuro"); brilho(p, 11.6, 11.8, "neve", 0.5); p.poli([[13.3, 26.8], [13.6, 27.7], [14, 26.9]], "neve", { semLinha: 1, tom: 4 }); },
  nevasco(p) { for (const x of [16, 17.4, 18.8]) p.poli([[x, 29.5], [x + 0.5, 31.6], [x + 1.2, 29.5]], "gelo", { tom: 3, semLinha: 1 }); for (const [x, y] of [[10, 20.4], [12.4, 21.2], [14.8, 20.8]]) tufo(p, x, y, "pelo", 2); p.ponto(1.2, 16.9, "pelo", 4); for (const x of [3, 4.4]) p.poli([[x, 19.7], [x + 0.4, 21.3], [x + 0.9, 19.8]], "gelo", { tom: 4, semLinha: 1 }); for (const pts of [[[19.6, 10], [19.8, 14]], [[24, 11.4], [23.8, 15]]]) p.traco(pts, 0.4, "pelo", 4); tufo(p, 5.4, 19.6, "pelo", 1.8); },
  lavareco(p, f) { const l = f ? 3 : 2; for (const pts of [[[12.2, 23.4], [14, 24.8], [16, 23.6]], [[17.6, 23], [19, 25], [21.6, 24]], [[22.2, 26.4], [25, 26.8]]]) p.traco(pts, 0.42, "lava2", l); garras(p, [9.8, 11, 12.2], 30.8, "crosta"); garras(p, [19.8, 21, 22.2], 30.8, "crosta"); p.ponto(3.9, 23.2, "escuro", 0); brilho(p, 7.6, 20.4, "lava2", 0.8); p.traco([[4, 26.2], [7.6, 26.8]], 0.4, "lava2", 1); for (const [x, y] of [[26.6, 26], [28.6, 24.8]]) p.el(x, y, 0.75, 0.55, "crosta", { luz: 0.2 }); },
  vulcanor(p, f) { const l = f ? 4 : 3; for (const pts of [[[16.5, 8], [14.5, 12], [15, 16], [13, 20]], [[19.5, 8], [21.5, 13], [21, 17.5]]]) p.traco(pts, 0.36, "lava2", l); for (const pts of [[[15, 16], [17.4, 18.4]], [[21.4, 13], [24.4, 16.8]], [[13, 20], [10.4, 21.4]]]) p.traco(pts, 0.4, "lava", 2); garras(p, [9.2, 10.6, 12], 31.2, "lava2", 0.7); garras(p, [21.2, 22.6, 24], 31.2, "lava2", 0.7); p.traco([[0.6, 22.6], [4.6, 23]], 0.35, "escuro", 0); p.ponto(1.2, 21.5, "lava", 2); p.traco([[7, 20.4], [8.6, 22.6]], 0.4, "escuro", 1); },
  escorpiao(p, f) { for (const [x, y] of [[14, 22.2], [18, 21.4], [22, 22.2]]) brilho(p, x, y, "barriga", 0.9); for (const [x, y] of [[12, 20.6], [16, 20], [20, 20], [24, 21.4]]) p.poli([[x - 0.7, y + 0.9], [x, y - 0.9], [x + 0.8, y + 0.9]], "casca", { luz: 0.2 }); for (const y of [20.4, 28]) p.traco([[0.8, y], [2.6, y + 0.4]], 0.35, "escuro", 0); p.traco([[7.4, 25.6], [6.6, 27.4]], 0.5, "ferrao", 1); p.traco([[8.8, 26], [8.4, 27.8]], 0.5, "ferrao", 1); p.el(21.4, 8.2, 0.9, 0.7, "veneno", { semLinha: 1, tom: f ? 3 : 1 }); },
};
