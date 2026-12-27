// Os animais, seres e dragões na visão de cima. As peças do corpo (as mesmas dos modelos da primeira pessoa) são
// pintadas direto, com 3 pontos por pixel de arte: corpo redondo de verdade, luz em degraus, pelo, escama ou pena,
// sombra onde uma parte passa na frente da outra. A vista é levemente de lado, para aparecerem as quatro patas.
// Roda na oficina (outra linha do processador); aqui dentro nada mexe na página.
export const captura = { ligada: false };

const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const DESCE = 0.42, ABRE = 0.26; // quanto a profundidade desce e vai para o lado no desenho
const LUZ = [0.36, 0.5, 0.79];
const NIVEIS = [0.36, 0.5, 0.65, 0.8, 0.94, 1.07, 1.2];
const TEXTURAS = { // u: ao longo do corpo, v: na altura (em pontos)
  pelo(u, v) { const l = Math.floor(v / 1.5), q = u / 6 + hash(l, 3) * 5, f = q - Math.floor(q); return (hash(l, Math.floor(q)) - 0.5) * 0.16 + (f < 0.18 ? -0.09 : f > 0.75 ? 0.05 : 0); },
  escama(u, v) { const l = Math.floor(v / 2.6), x = u / 3.4 + (l & 1) * 0.5, dx = x - Math.floor(x) - 0.5, dy = v / 2.6 - l; return Math.hypot(dx * 1.7, dy * 0.95) > 0.86 ? -0.14 : dy < 0.4 ? 0.07 : 0; },
  pena(u, v) { const l = Math.floor((v + u * 0.35) / 3.4), x = (u - v * 0.35) / 5.5 + (l & 1) * 0.5, dx = x - Math.floor(x) - 0.5, dy = (v + u * 0.35) / 3.4 - l; return Math.hypot(dx * 1.6, dy) > 0.84 ? -0.15 : dy < 0.35 ? 0.07 : 0; },
  pedra(u, v) {
    let a = 9, b = 9, s = 0; const x = u / 7, y = v / 7, cx = Math.floor(x), cy = Math.floor(y);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const d = Math.hypot(x - cx - i - hash(cx + i, cy + j), y - cy - j - hash(cx + i + 50, cy + j)); if (d < a) { b = a; a = d; s = hash(cx + i, cy + j + 9); } else if (d < b) b = d; }
    return b - a < 0.12 ? -0.26 : (s - 0.5) * 0.2;
  },
};

function pintar(pecas, zMin, op) {
  let alt = 0, xa = 1e9, xb = -1e9, yMax = -1e9;
  for (const { bb } of pecas) { alt = Math.max(alt, bb[5]); xa = Math.min(xa, bb[0]); xb = Math.max(xb, bb[1]); yMax = Math.max(yMax, bb[3]); }
  let k = op.k || 1;
  if (op.antigo) k = Math.max(k, Math.min((op.antigo[1] * 0.95) / (alt * 16), (op.antigo[0] * 1.1) / ((xb - xa) * 16))); // do tamanho do desenho antigo, para continuar fácil de ver
  const D = 48 * k;
  // as peças viram bolas achatadas: a peça comprida é uma fileira de bolinhas bem juntas
  const bolas = [];
  for (const p of pecas) {
    const min = (p.pri === 3 ? 1.35 : p.pri === 4 ? 0.5 : 0.6) / D;
    if (p.pri >= 3 && (p.t ? p.pts[0][1] : p.c[1]) < 0) continue; // o olho do outro lado não aparece
    if (p.t === 0) { bolas.push([p.c[0], p.c[1], p.c[2], Math.max(min, p.r[0]), Math.max(min, p.r[1]), Math.max(min, p.r[2]), p]); continue; }
    for (let i = 0; i + 1 < p.pts.length; i++) {
      const a = p.pts[i], b = p.pts[i + 1], ra = p.rs[i], rb = p.rs[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * D / 0.7));
      for (let q = i ? 1 : 0; q <= n; q++) { const t = q / n, r = Math.max(min, ra + (rb - ra) * t); bolas.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r, r, r, p]); }
    }
  }
  const px = (x, y) => (x - (y - yMax) * ABRE) * D, py = (y, z) => (-z + (y - yMax) * DESCE) * D;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y, z, a, b, c] of bolas) { const X = px(x, y), Y = py(y, z), l = Math.hypot(a, b * ABRE) * D, h = Math.hypot(c, b * DESCE) * D; x0 = Math.min(x0, X - l); x1 = Math.max(x1, X + l); y0 = Math.min(y0, Y - h); y1 = Math.max(y1, Y + h); }
  if (zMin > -9) y1 = Math.min(y1, 2);
  const W = Math.ceil((x1 - x0 + 4) / 3) * 3, H = Math.ceil((y1 - y0 + 3) / 3) * 3, ox = -x0 + 2, oy = H - 1.5 - y1;
  const prof = new Float32Array(W * H).fill(-1e9), quem = new Int32Array(W * H).fill(-1), luz = new Float32Array(W * H), cor = new Array(W * H), ids = new Map(pecas.map((p, i) => [p, i]));
  for (const [cx, cy, cz, a, b, c, p] of bolas) {
    const X = px(cx, cy) + ox, Y = py(cy, cz) + oy, l = Math.hypot(a, b * ABRE) * D, h = Math.hypot(c, b * DESCE) * D, id = ids.get(p), frente = p.pri * 1.2 / D;
    const ia = a * a, ib = b * b, ic = c * c, A = ABRE * ABRE / ia + 1 / ib + DESCE * DESCE / ic;
    for (let j = Math.max(0, Math.floor(Y - h)); j <= Math.min(H - 1, Y + h); j++) for (let i = Math.max(0, Math.floor(X - l)); i <= Math.min(W - 1, X + l); i++) {
      // olhar daquele ponto para dentro do desenho até bater na bola
      const ux = (i + 0.5 - ox) / D - yMax * ABRE - cx, uz = -(j + 0.5 - oy) / D - yMax * DESCE - cz;
      const B = (ux * ABRE) / ia - cy / ib + (uz * DESCE) / ic, C = (ux * ux) / ia + (cy * cy) / ib + (uz * uz) / ic - 1, q = B * B - A * C;
      if (q < 0) continue;
      const y = (-B + Math.sqrt(q)) / A, o = j * W + i;
      if (y + frente <= prof[o]) continue;
      const x = ux + ABRE * y, z = uz + DESCE * y;
      if (z + cz < zMin || (typeof p.cor === "function" && !p.cor(x + cx, y, z + cz))) continue; // abaixo do chão ou furo da peça (asa rasgada)
      let nx = x / ia, ny = (y - cy) / ib, nz = z / ic; const n = Math.hypot(nx, ny, nz) || 1;
      nx /= n; ny /= n; nz /= n;
      prof[o] = y + frente; quem[o] = id;
      luz[o] = nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2];
      cor[o] = [x + cx, y, z + cz, p];
    }
  }
  const saida = new Uint32Array(W * H), tinta = (r, g, b) => ((255 << 24) | (Math.min(255, Math.max(0, b)) << 16) | (Math.min(255, Math.max(0, g)) << 8) | Math.min(255, Math.max(0, r))) >>> 0;
  const tex = TEXTURAS[op.textura], perto = 2.2 / D, e = 1.1 / D;
  const corDe = (p, x, y, z) => { // média de três pontinhos: a cor não vira chuvisco
    if (typeof p.cor !== "function") return p.cor;
    const a = p.cor(x, y, z);
    if (a[3]) return a;
    const b = p.cor(x + e, y, z - e) || a, c = p.cor(x - e, y, z - e) || a;
    return [(a[0] * 2 + b[0] + c[0]) / 4, (a[1] * 2 + b[1] + c[1]) / 4, (a[2] * 2 + b[2] + c[2]) / 4];
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i;
    if (quem[o] < 0) continue;
    const [x, y, z, p] = cor[o], c = corDe(p, x, y, z);
    if (c[3] || p.pri >= 3) { saida[o] = tinta(...c.slice(0, 3)); cor[o] = c; continue; } // olhos e partes que brilham
    let l = 0.5 + luz[o] * 0.62;
    if (tex && p.pri < 2) l += tex((x - z * 0.25) * D, -z * D);
    if (luz[o] < -0.05 && j > 0) l += 0.05; // luz do chão
    // sombra da parte que passa na frente, e um risco fino na divisa
    let s = 0;
    for (const [a, b, f] of [[0, -1, 0.3], [1, 0, 0.2], [-1, 0, 0.2], [0, -2, 0.18], [1, -2, 0.12], [0, -3, 0.1]]) {
      const x2 = i + a, y2 = j + b;
      if (x2 < 0 || y2 < 0 || x2 >= W) continue;
      const q = y2 * W + x2;
      if (quem[q] >= 0 && quem[q] !== quem[o] && prof[q] - prof[o] > perto) s = Math.max(s, f);
    }
    l -= s;
    const t = Math.max(0, Math.min(6, Math.round(l * 5.4 + ((i ^ j) & 1 ? 0.13 : -0.13)))), v = NIVEIS[t], frio = Math.max(0, 3 - t) * 0.07, quente = Math.max(0, t - 4) * 0.07;
    const m = (a, f, q) => (a * v * (1 - frio) + f * frio) * (1 - quente) + q * quente + (t - 2) * 2.2; // sombra puxa para o azul, luz para o creme
    saida[o] = tinta(m(c[0], 26, 255), m(c[1], 18, 240), m(c[2], 52, 205)); cor[o] = c;
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { // contorno da cor da parte, bem escuro
    const o = j * W + i;
    if (quem[o] >= 0) continue;
    const q = j > 0 && quem[o - W] >= 0 ? o - W : i > 0 && quem[o - 1] >= 0 ? o - 1 : i < W - 1 && quem[o + 1] >= 0 ? o + 1 : j < H - 1 && quem[o + W] >= 0 ? o + W : -1;
    if (q >= 0) { const c = cor[q], f = q === o + W ? 0.36 : 0.24; saida[o] = tinta(c[0] * f + 6, c[1] * f + 2, c[2] * f + 10); }
  }
  return { w: W, h: H, cor: saida };
}

// monta as peças (sem virar cubinhos) e pinta
export function retratar(fazer, op) {
  captura.ligada = true;
  let r;
  try { r = fazer(); } finally { captura.ligada = false; }
  return r && pintar(r.pecas, r.zMin, op);
}
// os pontos pintados viram os dois desenhos: indo para a direita (d) e para a esquerda (e)
export function emTela(r) {
  const tela = (espelho) => {
    const c = document.createElement("canvas");
    c.width = r.w; c.height = r.h;
    const g = c.getContext("2d"), img = g.createImageData(r.w, r.h), d = new Uint32Array(img.data.buffer);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) d[y * r.w + (espelho ? r.w - 1 - x : x)] = r.cor[y * r.w + x];
    g.putImageData(img, 0, 0);
    return c;
  };
  return { d: tela(false), e: tela(true), w: r.w / 3, h: r.h / 3 };
}
// guarda os retratos prontos e pede os que faltam: todas as poses de uma vez, para nenhuma piscar andando
export class Retratos {
  constructor(encomendar) { this.prontos = new Map(); this.pedidos = new Set(); this.encomendar = encomendar; }
  pegar(tipo, chave, pose, poses, args, op, fazer) {
    if (!this.pedidos.has(chave)) {
      this.pedidos.add(chave);
      const uma = (p) => {
        const guardar = (r) => { if (r) this.prontos.set(chave + ":" + p, emTela(r)); };
        this.encomendar("retrato", [tipo, args(p), op], guardar, () => setTimeout(() => guardar(retratar(() => fazer(...args(p)), op)), 30));
      };
      poses.forEach(uma);
    }
    return this.prontos.get(chave + ":" + pose) || this.prontos.get(chave + ":" + poses[0]) || null;
  }
}
