// Árvores geradas pixel a pixel, no mesmo traço fino dos personagens (1 ponto = 1 pixel da tela; 3 pontos = 1 pixel de arte).
//
// Cada espécie (ESPECIES) é uma receita que desenha numa Tela. O pé do tronco fica na última linha.
// Três tamanhos: 0 pequena, 1 média, 2 grande (2x o personagem). O mapa escolhe o tamanho pelo que há em volta,
// para a copa não tampar trilhas, casas nem moradores.
// O desenho é feito só quando precisa, de preferência fora da linha principal (pintor.js).

// ---------- Ruído ----------
function h(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function ruido(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi, s), b = h(xi + 1, yi, s), c = h(xi, yi + 1, s), d = h(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const pal = (...hs) => hs.map(rgb);

// ---------- Tela de pixels ----------
class Tela {
  constructor(w, hh) {
    this.w = w; this.h = hh;
    this.d = new Uint8ClampedArray(w * hh * 4);
  }
  dentro(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  pos(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (!this.dentro(x, y)) return;
    const k = (y * this.w + x) * 4;
    this.d[k] = c[0]; this.d[k + 1] = c[1]; this.d[k + 2] = c[2]; this.d[k + 3] = 255;
  }
  cheio(x, y) { return this.dentro(x, y) && this.d[(y * this.w + x) * 4 + 3] > 0; }
}

// ---------- Paletas ----------
// copa: [contorno, escuro, médio, claro, brilho]   tronco: [contorno, escuro, médio, claro]
const COPA = {
  campo: pal("#13301a", "#357a30", "#4f9a3e", "#6fba55", "#9ad66e"),
  campoVelha: pal("#102814", "#2c6a2a", "#438a38", "#5ea64a", "#88c463"),
  sombria: pal("#0a1d10", "#1d4a25", "#2a6232", "#3c7a3e", "#559650"),
  sombriaVelha: pal("#081709", "#173d1e", "#22522a", "#306a36", "#467f45"),
  hibrida: pal("#0f2716", "#2a6230", "#3a7a3a", "#53954a", "#74b05c"),
  pinheiroClaro: pal("#0f2a16", "#2f7034", "#3f8a3e", "#5aa64e", "#82c266"),
  pinheiro: pal("#0c2212", "#1f5228", "#2f7236", "#4f9a4a", "#6cb25c"),
  pinheiroNeve: pal("#0c1f18", "#1d4634", "#2a5e44", "#3e7656", "#5a9070"),
  palmeira: pal("#163010", "#3a7a28", "#55a038", "#7cc04c", "#a8dc70"),
  rocha: pal("#140e0d", "#2e2421", "#43352f", "#5e4b43", "#7d665b"),
  crosta: pal("#0e0807", "#1c1210", "#2a1c18", "#3a2a24", "#4c3a32"),
  // Floresta Espiritual (Parte 9): folhas azuladas que parecem brilhar
  espiritual: pal("#0c2234", "#245a80", "#3582a8", "#5fb4d2", "#b4ecff"),
  espiritualLilas: pal("#1a1834", "#3e3c80", "#5a5aa8", "#8a8ad8", "#d4d0ff"),
  tropical: pal("#0e3a10", "#1e7a1c", "#2fa02a", "#58c844", "#9ae86a"),
  tropicalEscura: pal("#0a2c0c", "#176418", "#228822", "#3aa836", "#6ac454"),
  espiritualVerde: pal("#0a2a2a", "#1f6a64", "#2e8a80", "#52b8a8", "#a8f0e0"),
};
const TRONCO = {
  normal: pal("#2a1608", "#55321a", "#7a4a24", "#94602f"),
  escuro: pal("#1a0e06", "#3e2412", "#5a361c", "#734828"),
  palmeira: pal("#3a2410", "#8a6236", "#a87c48", "#c69a5e"),
  seco: pal("#2a1e16", "#5e4a3a", "#7c6550", "#9a8268"),
  queimado: pal("#050404", "#141110", "#221d1b", "#36302c"),
  rocha: pal("#120c0b", "#2a201d", "#3e302b", "#56443c"),
  prata: pal("#1a2230", "#6a7c90", "#9aaec0", "#d4e2ee"),
  obsidiana: pal("#050306", "#140c14", "#24141e", "#3a1e28"),
};
const NEVE = pal("#94afc6", "#c9ddec", "#e6f0f8", "#ffffff");
const MUSGO_CORES = pal("#2f6a2a", "#4a8a38");
const LAVA = pal("#b8320f", "#ff7a1a", "#ffc24a");
const TOCA = pal("#120804", "#2a1608");

// ---------- Peças ----------
const E = 3; // pontos por pixel de arte
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
// das 5 cores da paleta para 9 tons, do mais escuro ao brilho
const rampas = new Map();
function rampa(p) {
  let r = rampas.get(p);
  if (!r) rampas.set(p, r = [mix(p[0], p[1], 0.45), p[1], mix(p[1], p[2], 0.5), p[2], mix(p[2], p[3], 0.45), p[3], mix(p[3], p[4] ?? p[3], 0.5), p[4] ?? p[3], mix(p[4] ?? p[3], [255, 255, 235], 0.22)]);
  return r;
}
const tom = (r, l) => r[Math.max(0, Math.min(8, Math.round((l + 1) * 4)))]; // l: -1 (sombra) a 1 (luz)

// Copa: tufos sobrepostos de cima para baixo, cada um com a parte de cima na luz, e folhinhas por cima
function copa(t, cx, cy, rx, ry, p, { semente = 0, mescla = null, pedra = false, veios = false, solto = 1 } = {}) {
  const S = (i, k) => h(i, k, semente + 77), m = Math.min(rx, ry), tufos = [];
  const n = pedra ? 11 : 13;
  for (let i = 0; i < n; i++) { // por fora
    const a = (i / n) * Math.PI * 2 + S(i, 1) * 0.35, d = 0.52 + S(i, 2) * 0.24, r = m * (0.2 + S(i, 3) * 0.2);
    tufos.push([cx + Math.cos(a) * (rx * d), cy + Math.sin(a) * (ry * d), Math.min(r, ry * (1 - d * Math.abs(Math.sin(a))) * 0.84)]);
  }
  for (let i = 0; i < n; i++) { // por dentro
    const a = i * 2.4 + S(i, 4), d = Math.sqrt((i + 0.4) / n) * 0.66;
    tufos.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, m * (0.24 + S(i, 5) * 0.14)]);
  }
  tufos.sort((a, b) => a[1] - b[1]);
  const L = new Float32Array(t.w * t.h).fill(NaN), Q = new Uint8Array(t.w * t.h);
  // miolo escuro, para não ficar furo entre os tufos
  for (let y = Math.floor(cy - ry * 0.75); y < cy + ry * 0.75; y++) for (let x = Math.floor(cx - rx * 0.75); x < cx + rx * 0.75; x++) {
    if (((x - cx) / (rx * 0.6)) ** 2 + ((y - cy) / (ry * 0.6)) ** 2 < 1 && t.dentro(x, y)) L[y * t.w + x] = -0.9;
  }
  tufos.forEach(([bx, by, r], q) => {
    const fase = S(q, 6) * 6.3, qual = mescla && S(q, 7) > 0.5 ? 1 : 0;
    for (let y = Math.floor(by - r * 1.2); y <= by + r * 1.2; y++) for (let x = Math.floor(bx - r * 1.2); x <= bx + r * 1.2; x++) {
      if (!t.dentro(x, y)) continue;
      const nx = (x + 0.5 - bx) / r, ny = (y + 0.5 - by) / r, ang = Math.atan2(ny, nx);
      const beira = pedra ? 1 + 0.07 * Math.sign(Math.sin(ang * 3 + fase)) : 1 + 0.07 * Math.sin(ang * 5 + fase) + 0.09 * Math.sin(ang * 11 + fase * 3) * solto;
      const d = Math.hypot(nx, ny);
      if (d > beira) continue;
      let l = (-nx * 0.5 - ny * 0.95) * 0.85 + (-(x - cx) / rx * 0.4 - (y - cy) / ry * 0.6) * 0.6 - 0.08;
      if (d > beira - 0.16 && ny > -0.1) l -= 0.5; // a barra de baixo do tufo some na sombra
      if (pedra) l = Math.round(l * 3) / 3 + (ruido(x / 5, y / 4, semente) - 0.5) * 0.5;
      const k = y * t.w + x;
      L[k] = l; Q[k] = qual;
    }
  });
  if (!pedra) { // folhinhas: cada uma clara em cima, com a sombra dela embaixo
    const total = Math.floor((rx * ry * 3.1) / 7);
    for (let i = 0; i < total; i++) {
      const x = Math.floor(cx + (h(i, 11, semente) * 2 - 1) * rx * 1.1), y = Math.floor(cy + (h(i, 12, semente) * 2 - 1) * ry * 1.1);
      if (!t.dentro(x, y) || !t.dentro(x + 3, y + 2)) continue;
      const k = y * t.w + x, l = L[k];
      if (Number.isNaN(l)) continue;
      const v = l + 0.1 + h(i, 13, semente) * 0.28, vira = h(i, 14, semente) < 0.5;
      const forma = vira ? [[0, 0], [1, 0], [1, 1], [2, 1]] : [[1, 0], [2, 0], [0, 1], [1, 1]];
      for (const [a, b] of forma) if (!Number.isNaN(L[k + b * t.w + a])) L[k + b * t.w + a] = v;
      for (const [a, b] of vira ? [[0, 1], [2, 2]] : [[2, 1], [0, 2]]) if (!Number.isNaN(L[k + b * t.w + a])) L[k + b * t.w + a] = l - 0.3;
    }
  }
  const r0 = rampa(p), r1 = mescla ? rampa(mescla) : r0;
  const vazio = (x, y) => !t.dentro(x, y) || Number.isNaN(L[y * t.w + x]);
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    const k = y * t.w + x;
    if (Number.isNaN(L[k])) continue;
    const beira = vazio(x - 1, y) || vazio(x + 1, y) || vazio(x, y - 1) || vazio(x, y + 1);
    let c = beira ? p[0] : tom(Q[k] ? r1 : r0, L[k]);
    if (!beira && veios) { // lava escorrendo por dentro da crosta
      const v = Math.abs(ruido(x / 9, y / 12, semente + 21) - 0.5);
      if (v < 0.03) c = LAVA[v < 0.012 ? 2 : 1]; else if (v < 0.05) c = LAVA[0];
    }
    t.pos(x, y, c);
  }
  return L;
}

// Um galho ou raiz que afina: linha de (x0,y0) a (x1,y1) com uma curva, luz na esquerda e em cima
function ramo(t, x0, y0, x1, y1, g0, g1, p, semente = 0, curva = 0) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) || 1, nx = -(y1 - y0) / n, ny = (x1 - x0) / n, r = rampa(p);
  for (let i = 0; i <= n; i++) {
    const k = i / n, d = Math.sin(k * Math.PI) * curva, g = (g0 + (g1 - g0) * k) / 2;
    const x = x0 + (x1 - x0) * k + nx * d, y = y0 + (y1 - y0) * k + ny * d;
    for (let b = -Math.ceil(g); b <= g; b++) for (let a = -Math.ceil(g); a <= g; a++) {
      if (a * a + b * b > g * g + 0.3) continue;
      const beira = a * a + b * b > (g - 0.9) ** 2;
      if (g < 1) t.pos(x + a, y + b, p[1]);
      else if (beira && a + b >= 0) t.pos(x + a, y + b, p[0]);
      else t.pos(x + a, y + b, tom(r, -(a + b * 0.8) / g * 0.55 + (h(i, a, semente) - 0.5) * 0.45));
    }
  }
}

// Tronco: mais largo embaixo, casca com sulcos, sombra da copa em cima e raízes agarradas no chão
function tronco(t, cx, y0, larg, p, { semente = 0, raiz = 1, musgo = null, copaY = 0 } = {}) {
  const base = t.h - 1, r = rampa(p), alt = base - y0;
  for (let k = 0; k < 2 + raiz * 2; k++) { // raízes por trás
    const lado = k % 2 ? 1 : -1, comp = larg * (0.55 + h(k, 1, semente) * 0.5) * (raiz ? 1 : 0.55);
    ramo(t, cx + lado * larg * 0.25, base - larg * 0.55 - h(k, 2, semente) * 4, cx + lado * (larg * 0.45 + comp), base - 1 - (k > 1 ? 3 : 0), larg * 0.34, 1.6, p, semente + k, lado * -2);
  }
  for (let y = y0; y <= base; y++) {
    const f = (base - y) / alt, torto = Math.sin(f * 3 + semente) * larg * 0.07 * Math.min(1, (1 - f) * 4);
    const l = larg * (0.8 + 0.55 * Math.max(0, 1 - f * 5) ** 2 + 0.12 * f), xa = Math.round(cx + torto - l / 2), xb = Math.round(cx + torto + l / 2);
    for (let x = xa; x <= xb; x++) {
      if (x === xa || x === xb) { t.pos(x, y, p[0]); continue; }
      const u = (x - xa) / (xb - xa), sulco = ruido(x * 0.55, y * 0.11, semente + 5);
      let v = 0.75 - u * 1.5 + (sulco - 0.5) * 0.9;
      if (Math.abs(sulco - 0.5) < 0.05) v -= 0.55; // sulco fundo da casca
      if (y < copaY + 14) v -= 0.6 * (1 - Math.max(0, y - copaY) / 14); // sombra da copa
      let c = tom(r, v);
      if (musgo && u < 0.6 && ruido(x / 5, y / 7, semente + 8) > 0.42 + f * 0.6) c = tom(rampa(musgo), v + (h(x, y, 3) - 0.4) * 0.5);
      t.pos(x, y, c);
    }
  }
}

// Buraco no tronco (toca de esquilo / ninho de pica-pau), centro em pontos
function buraco(t, cx, cy, p) {
  for (let y = -7; y <= 7; y++) for (let x = -5; x <= 5; x++) {
    const d = (x / 5) ** 2 + (y / 7) ** 2;
    if (d <= 1) t.pos(cx + x, cy + y, d > 0.62 ? (y > 0 ? p[3] : p[0]) : y < -2 ? TOCA[0] : TOCA[1]);
  }
}

// Pinheiro: andares de galhos caídos, com agulhas na barra e neve em cima (opcional)
function pinheiro(t, cx, base, larg, p, { andares = 7, neve = 0, semente = 0 } = {}) {
  const r = rampa(p), rn = [NEVE[0], NEVE[1], NEVE[2], NEVE[3]], dono = new Int8Array(t.w * t.h).fill(-1);
  for (let k = andares - 1; k >= 0; k--) { // de baixo para cima: o andar de cima fica por cima
    const y0 = Math.max(0, (base * (k - 0.35)) / andares), y1 = (base * (k + 1.12)) / andares;
    const hw = larg * (0.2 + 0.8 * ((k + 1) / andares) ** 0.85) * (0.94 + h(k, 1, semente) * 0.12);
    for (let x = Math.floor(cx - hw); x <= cx + hw; x++) {
      const u = (x + 0.5 - cx) / hw, au = Math.abs(u);
      const galhoN = Math.floor((u + 1) * (3 + k * 0.7)), dentroG = ((u + 1) * (3 + k * 0.7)) % 1; // cada galho do andar
      const cai = h(galhoN, k, semente + 2) * 4;
      const ponta = Math.abs(dentroG - 0.5) * 2; // 0 no meio do galho, 1 na divisa
      const cima = y0 + au ** 1.35 * (y1 - y0) * 0.82, baixo = y1 - (1 - au) * 1.5 + cai - ponta * 6 + ((x + k) % 3 === 0 ? 2 : 0) - au ** 3 * 5;
      for (let y = Math.floor(cima); y <= baixo; y++) {
        if (!t.dentro(x, y)) continue;
        const f = (y - cima) / Math.max(1, baixo - cima);
        let v = 0.55 - f * 0.95 - u * 0.5 - ponta * 0.25 + (h((x + y * 2) >> 1, y - x, semente) - 0.5) * 0.55; // agulhas na diagonal
        if (y > baixo - 2) v = -1;
        let c = tom(r, v);
        if (neve && f < neve * (0.75 - ponta * 0.35) + (h(x >> 1, k, semente + 4) - 0.5) * 0.25) c = rn[v > 0.25 ? 3 : v > -0.15 ? 2 : v > -0.5 ? 1 : 0];
        t.pos(x, y, c); dono[y * t.w + x] = k;
      }
    }
  }
  contorno(t, p[0], dono);
}
function contorno(t, cor, marca) {
  const fora = (x, y) => !t.dentro(x, y) || marca[y * t.w + x] < 0;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (!fora(x, y) && (fora(x - 1, y) || fora(x + 1, y) || fora(x, y - 1))) t.pos(x, y, cor);
}

// ---------- Receitas (w, a: largura e altura em pixels de arte) ----------
function redonda(w, a, s, { copaP, troncoP = TRONCO.normal, mescla = null, larg = 0.15, raiz = 1, toca = false, veios = false, pedra = false, musgo = null, cipo = false, alta = 0.72, luzes = 0, frutas = null }) {
  const t = new Tela(w * E, a * E), cx = t.w / 2, ry = (t.h * alta) / 2, cy = ry * 1.02 + 1, rx = t.w / 2 - 3, lt = Math.max(9, t.w * larg);
  const fundo = cy + ry * 0.8;
  tronco(t, cx, Math.round(cy), lt, troncoP, { semente: s, raiz, musgo, copaY: fundo });
  for (const lado of [-1, 1]) ramo(t, cx, fundo + 8, cx + lado * rx * 0.55, cy + ry * 0.35, lt * 0.5, 3, troncoP, s + lado, lado * 3);
  copa(t, cx, cy, rx, ry, copaP, { semente: s, mescla, pedra, veios });
  if (cipo) for (let i = 0; i < 6; i++) { // cipós pendurados
    const x = Math.round(cx + (h(i, 61, s) * 2 - 1) * rx * 0.7), y = Math.round(cy + ry * 0.55), n = 14 + h(i, 62, s) * a * 0.45;
    for (let j = 0; j < n; j++) { const X = x + Math.round(Math.sin(j / 6 + i) * 1.2); t.pos(X, y + j, copaP[j % 5 ? 1 : 3]); if (j % 5 === 2) t.pos(X + (j % 2 ? 1 : -1), y + j, copaP[2]); }
  }
  if (frutas) for (let i = 0; i < 16; i++) {
    const x = Math.round(cx + (h(i, 63, s) * 2 - 1) * rx * 0.8), y = Math.round(cy + (h(i, 64, s) * 2 - 1) * ry * 0.75);
    if (!t.cheio(x, y)) continue;
    for (const [q, b, c] of [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 0], [2, 1, 0], [1, 2, 0]]) t.pos(x + q, y + b, frutas[c]);
  }
  if (toca) buraco(t, Math.round(cx), (a - TOCA_ALT) * E, troncoP);
  if (luzes) {
    t.luzes = [];
    for (let i = 0; i < luzes * 8 && t.luzes.length < luzes; i++) {
      const x = Math.floor(h(i, 30, s) * w), y = Math.floor(h(i, 31, s) * a * alta);
      if (!t.cheio(x * E, y * E) || !t.cheio(x * E - 6, y * E) || !t.cheio(x * E + 6, y * E + 6)) continue;
      for (const [q, b] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]) t.pos(x * E + q, y * E + b, rgb("#e8ffff"));
      t.luzes.push([x, y]);
    }
  }
  return t;
}
const TOCA_ALT = 13; // altura do buraco no tronco, em pixels de arte a partir do chão

function conifera(w, a, s, { copaP, troncoP = TRONCO.normal, neve = 0 }) {
  const t = new Tela(w * E, a * E), cx = t.w / 2;
  tronco(t, cx, Math.round(t.h * 0.5), Math.max(6, w * 0.32), troncoP, { semente: s, raiz: 0, copaY: t.h * 0.86 });
  pinheiro(t, cx, t.h * 0.86, t.w / 2 - 2, copaP, { andares: Math.max(4, Math.round(a / 8)), neve, semente: s });
  return t;
}

function palmeira(w, a, s) {
  const t = new Tela(w * E, a * E), p = COPA.palmeira, tp = TRONCO.palmeira, r = rampa(p), rt = rampa(tp), base = t.h - 1;
  const comp = Math.min(t.w * 0.58, t.h * 0.46), topoY = Math.round(comp * 0.46), curva = (h(1, 1, s) - 0.5) * t.w * 0.2;
  const xDe = (y) => t.w / 2 + curva * ((base - y) / (base - topoY)) ** 2 - curva * 0.5;
  const tx = xDe(topoY), lt = Math.max(3, t.w * 0.036);
  for (let y = topoY; y <= base; y++) { // tronco com anéis
    const f = (base - y) / base, l = lt * (1 + 0.7 * Math.max(0, 1 - f * 7)), anel = Math.round((y + s) % 7);
    for (let x = Math.round(xDe(y) - l); x <= xDe(y) + l; x++) {
      const u = (x - xDe(y)) / l;
      t.pos(x, y, Math.abs(u) > 0.86 ? tp[0] : anel === 0 ? tp[1] : tom(rt, 0.5 - u * 0.9 - (anel === 1 ? -0.3 : anel > 5 ? 0.4 : 0) - (y < topoY + 12 ? 0.5 : 0)));
    }
  }
  const folha = (ang, c, frente) => { // nervura em arco e folíolos caindo dos dois lados
    const n = Math.round(c);
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = tx + Math.cos(ang) * i, y = topoY + Math.sin(ang) * i * 0.62 + k * k * c * 0.55;
      const compF = Math.sin(Math.min(1, k * 1.25 + 0.12) * Math.PI) * c * 0.36 + 2;
      if (i % 2 === 0) for (let j = 0; j < compF; j++) {
        const q = j / compF, v = (frente ? 0.35 : -0.35) - q * 0.75 + (Math.cos(ang) < 0 ? 0.2 : -0.1) + (h(i, j, s) - 0.5) * 0.2;
        for (const [ox, oy] of [[0, 0], [1, 0]]) t.pos(x + Math.cos(ang) * j * 0.55 + ox, y + j * 0.85 + oy, q > 0.85 ? p[0] : tom(r, v));
      }
      t.pos(x, y - 1, frente ? p[4] : p[2]); t.pos(x, y, p[3]);
    }
  };
  for (let k = 0; k < 7; k++) folha(-Math.PI * 1.08 + (k / 6) * Math.PI * 1.16, comp * (0.82 + h(k, 3, s) * 0.14), false);
  for (let k = 0; k < 6; k++) folha(-Math.PI * 1.02 + ((k + 0.5) / 6) * Math.PI * 1.04 + (h(k, 4, s) - 0.5) * 0.2, comp * (0.68 + h(k, 5, s) * 0.16), true);
  for (const [ox, oy] of [[-5, 5], [4, 6], [0, 9]]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y < 11) t.pos(tx + ox + x, topoY + oy + y, x * x + y * y > 6 ? rgb("#2e1a0a") : x + y < -1 ? rgb("#a87440") : rgb("#6e4622"));
  return t;
}

// Árvore sem copa: galhos que se dividem até virar gravetos
function seca(w, a, s, { troncoP = TRONCO.seco, brasas = false, folhas = false } = {}) {
  const t = new Tela(w * E, a * E), p = [...troncoP, mix(troncoP[3], [255, 255, 255], 0.15)], pontas = [], lt = Math.max(7, t.w * 0.1);
  const cresce = (x, y, ang, comp, g, n) => {
    const x1 = Math.max(4, Math.min(t.w - 5, x + Math.cos(ang) * comp)), y1 = Math.max(3, y + Math.sin(ang) * comp);
    ramo(t, x, y, x1, y1, g, g * 0.66, p, s + n, (h(n, 2, s) - 0.5) * comp * 0.35);
    pontas.push([x1, y1]);
    if (n > 60 || comp < 7) return;
    const q = comp > t.h * 0.12 ? 3 : 2;
    for (let i = 0; i < q; i++) {
      const abre = q === 3 ? [-0.75, 0.1, 0.8][i] : [-0.5, 0.55][i];
      cresce(x1, y1, ang + abre * (0.75 + h(n, i + 3, s) * 0.5), comp * (0.58 + h(n, i + 8, s) * 0.16), g * 0.62, n * 3 + i + 1);
    }
  };
  const alto = t.h * 0.42;
  cresce(t.w / 2, t.h - alto + 3, -Math.PI / 2 + (h(0, 0, s) - 0.5) * 0.25, t.h * 0.17, lt * 0.95, 0);
  tronco(t, t.w / 2, Math.round(t.h - alto), lt, p, { semente: s, raiz: 1 });
  if (brasas) for (let y = Math.round(t.h * 0.5); y < t.h; y++) for (let x = 0; x < t.w; x++) {
    if (!t.cheio(x, y) || !t.cheio(x - 2, y) || !t.cheio(x + 2, y)) continue;
    const v = Math.abs(ruido(x / 6, y / 11, s + 21) - 0.5);
    if (v < 0.045) t.pos(x, y, LAVA[v < 0.015 ? 2 : v < 0.03 ? 1 : 0]);
  }
  if (folhas) pontas.forEach(([x, y], i) => { if (h(i, 6, s) < 0.45) { const c = rgb(["#b8862a", "#8a6a2a", "#c89a3a"][i % 3]); for (const [q, b] of [[0, 0], [1, 0], [1, 1], [2, 1]]) t.pos(x + q, y + b, c); } });
  return t;
}

// ---------- Catálogo: [quantas variantes, receita, opções, tamanhos [w, a] pequena/média/grande] ----------
const NORMAL = [[20, 26], [30, 42], [44, 62]], VELHA = [[24, 32], [36, 48], [52, 70]], PINHO = [[17, 28], [25, 44], [36, 66]], SECO = [[18, 24], [28, 38], [42, 56]], PALMA = [[28, 28], [40, 42], [56, 60]];
const CAQUI = pal("#a02818", "#f06a3a");
const ESPECIES = {
  // campo e transições
  comum: [4, redonda, { copaP: COPA.campo }, NORMAL],
  frutifera: [2, redonda, { copaP: COPA.campo, frutas: CAQUI }, NORMAL],
  velha: [2, redonda, { copaP: COPA.campoVelha, larg: 0.16 }, VELHA],
  velhaNinho: [2, redonda, { copaP: COPA.campoVelha, larg: 0.17, toca: true, alta: 0.6 }, VELHA],
  redondaEscura: [2, redonda, { copaP: COPA.hibrida }, NORMAL],
  robusta: [2, redonda, { copaP: COPA.campo, mescla: COPA.sombria, larg: 0.17 }, NORMAL],
  pinheiroClaro: [2, conifera, { copaP: COPA.pinheiroClaro }, PINHO],
  // Floresta Sombria
  pinheiro: [3, conifera, { copaP: COPA.pinheiro, troncoP: TRONCO.escuro }, PINHO],
  sombria: [2, redonda, { copaP: COPA.sombria, troncoP: TRONCO.escuro, musgo: COPA.hibrida, cipo: true }, NORMAL],
  velhaSombria: [2, redonda, { copaP: COPA.sombriaVelha, troncoP: TRONCO.escuro, larg: 0.17, musgo: COPA.hibrida, cipo: true }, VELHA],
  velhaToca: [2, redonda, { copaP: COPA.sombriaVelha, troncoP: TRONCO.escuro, larg: 0.18, toca: true, alta: 0.6, musgo: COPA.sombria }, VELHA],
  // gelo, deserto e vulcão
  pinheiroPoucaNeve: [2, conifera, { copaP: COPA.pinheiroNeve, neve: 0.35 }, PINHO],
  pinheiroNevado: [3, conifera, { copaP: COPA.pinheiroNeve, neve: 0.8 }, PINHO],
  palmeira: [3, palmeira, {}, PALMA],
  seca: [3, seca, { folhas: true }, SECO],
  queimada: [3, seca, { troncoP: TRONCO.queimado, brasas: true }, SECO],
  rochaVulcanica: [2, redonda, { copaP: COPA.rocha, troncoP: TRONCO.rocha, pedra: true, larg: 0.2 }, NORMAL],
  lavaEndurecida: [2, redonda, { copaP: COPA.crosta, troncoP: TRONCO.rocha, pedra: true, veios: true, larg: 0.2 }, NORMAL],
  // Floresta Espiritual e Terras Demoníacas
  espiritual: [3, redonda, { copaP: COPA.espiritual, troncoP: TRONCO.prata, luzes: 6 }, NORMAL],
  espiritualVerde: [1, redonda, { copaP: COPA.espiritualVerde, troncoP: TRONCO.prata, luzes: 6 }, NORMAL],
  espiritualLilas: [1, redonda, { copaP: COPA.espiritualLilas, troncoP: TRONCO.prata, luzes: 6 }, NORMAL],
  espiritualVelha: [2, redonda, { copaP: COPA.espiritual, mescla: COPA.espiritualLilas, troncoP: TRONCO.prata, luzes: 8, larg: 0.16 }, VELHA],
  ancia: [1, redonda, { copaP: COPA.espiritual, mescla: COPA.espiritualLilas, troncoP: TRONCO.prata, luzes: 34, larg: 0.17 }, [[64, 66], [90, 94], [112, 120]]],
  morta: [3, seca, { troncoP: TRONCO.obsidiana, brasas: true }, SECO],
  // Selva das Cachoeiras
  tropical: [2, redonda, { copaP: COPA.tropical, larg: 0.1, alta: 0.52, cipo: true }, VELHA],
  tropicalEscura: [2, redonda, { copaP: COPA.tropicalEscura, mescla: COPA.tropical, cipo: true, frutas: pal("#c88a10", "#ffd84a") }, VELHA],
};
// listas que o mapa sorteia
const LISTAS = {
  arvores: ["comum:0", "comum:1", "comum:2", "comum:3", "frutifera:0", "comum:0", "frutifera:1", "comum:2"],
  floresta: ["pinheiro:0", "pinheiro:1", "sombria:0", "pinheiro:2", "sombria:1"],
  espiritual: ["espiritual:0", "espiritual:1", "espiritualVerde:0", "espiritualLilas:0", "espiritualVelha:0"],
  tropical: ["tropical:0", "tropical:1", "tropicalEscura:0", "palmeira:1"],
  bordaCampo: ["velha:0", "velha:1", "pinheiroClaro:0", "comum:1"],
  bordaSombria: ["pinheiro:0", "pinheiro:2", "velhaSombria:0", "velhaSombria:1"],
  bordaNeve: ["pinheiroNevado:0", "pinheiroNevado:1", "pinheiroNevado:2"],
  bordaDeserto: ["palmeira:0", "palmeira:2", "seca:0", "seca:2"],
  bordaVulcao: ["queimada:0", "queimada:1", "rochaVulcanica:0", "lavaEndurecida:1"],
  bordaEspiritual: ["espiritualVelha:0", "espiritualVelha:1", "espiritualLilas:0"],
  bordaDemoniaca: ["morta:0", "morta:1", "lavaEndurecida:0"],
  bordaTropical: ["tropicalEscura:0", "tropicalEscura:1", "palmeira:0"],
};

// Desenha os pontos de uma árvore. nome: "especie:variante:tamanho"
export function pintarArvore(nome) {
  const [especie, v, tam] = nome.split(":"), [, receita, opc, medidas] = ESPECIES[especie];
  const t = receita(...medidas[+tam], (Object.keys(ESPECIES).indexOf(especie) + 1) * 131 + v * 13 + 7, opc);
  return { w: t.w, h: t.h, cores: t.d, luzes: t.luzes || null };
}

// Uma árvore do catálogo: medidas em pixels de arte; o desenho (img) nasce quando alguém precisa dele
class Arvore {
  constructor(nome) {
    const [especie, , tam] = nome.split(":"), [, , opc, medidas] = ESPECIES[especie];
    this.nome = nome;
    [this.width, this.height] = medidas[+tam];
    this.fator = this.height / medidas[0][1]; // quantas vezes maior que a pequena
    this.toca = opc.toca ? { x: this.width / 2, y: this.height - TOCA_ALT } : null;
    this.pronta = null;
  }
  receber({ w, h: a, cores, luzes }) {
    const c = document.createElement("canvas");
    c.width = w; c.height = a;
    c.getContext("2d").putImageData(new ImageData(cores, w, a), 0, 0);
    this.luzes = luzes; this.pronta = c;
  }
  get img() { if (!this.pronta) this.receber(pintarArvore(this.nome)); return this.pronta; }
}

export function criarArvores() {
  const todas = new Map(), listas = { ...LISTAS };
  for (const [nome, [n]] of Object.entries(ESPECIES)) listas[nome] ??= Array.from({ length: n }, (_, i) => `${nome}:${i}`);
  return {
    listas,
    pegar(nome, tam) { const k = `${nome}:${tam}`; if (!todas.has(k)) todas.set(k, new Arvore(k)); return todas.get(k); },
  };
}

// Musgo e raízes nas pedrinhas dos campos (usado pelo gerador de montanhas do mapa)
// musgo: verde puxado para o amarelo (não se confunde com a grama em volta)
export const MUSGO = { claro: pal("#5a7a28", "#7a9a34", "#a2be4c"), escuro: pal("#33502a", "#4a6a30", "#66883c") };
export const RAIZ = TRONCO.normal;
export { MUSGO_CORES };
