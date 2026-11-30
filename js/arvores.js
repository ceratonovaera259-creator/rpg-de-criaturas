// Árvores geradas pixel a pixel (Beta 2.0 Parte 5).
//
// Cada função monta uma árvore num canvas pequeno, em "pixels de arte" (o mapa amplia 3x).
// O pé do tronco fica sempre na última linha do canvas, então o mapa só precisa alinhar
// o canvas pela base do tile. Algumas árvores guardam onde fica a toca/ninho (canvas.toca),
// para o ambiente colocar o esquilo ou o pica-pau ali.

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
  canvas() {
    const c = document.createElement("canvas");
    c.width = this.w; c.height = this.h;
    c.getContext("2d").putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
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
// Copa feita de bolhas (círculos) unidas, com luz vindo de cima/esquerda
function copa(t, bolhas, p, { semente = 0, mescla = null, veios = null } = {}) {
  const dentro = (x, y) => bolhas.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r * r);
  const marca = new Uint8Array(t.w * t.h);
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (dentro(x, y)) marca[y * t.w + x] = 1;
  const em = (x, y) => x >= 0 && y >= 0 && x < t.w && y < t.h && marca[y * t.w + x];
  for (let y = 0; y < t.h; y++) {
    for (let x = 0; x < t.w; x++) {
      if (!em(x, y)) continue;
      let pal2 = p;
      if (mescla && ruido(x / 3.5, y / 3.5, semente + 9) > 0.5) pal2 = mescla;
      if (!em(x - 1, y) || !em(x + 1, y) || !em(x, y - 1) || !em(x, y + 1)) { t.pos(x, y, pal2[0]); continue; }
      // a bolha mais "funda" naquele ponto decide a luz
      let melhor = null, folga = -1;
      for (const b of bolhas) {
        const d = Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]);
        if (b[2] - d > folga) { folga = b[2] - d; melhor = b; }
      }
      const [cx, cy, r] = melhor;
      let l = (-(x + 0.5 - cx) * 0.55 - (y + 0.5 - cy) * 0.85) / r;
      l += (ruido(x / 2.6, y / 2.6, semente) - 0.5) * 0.7; // tufos de folhas
      const rr = h(x, y, semente + 3);
      let i = l > 0.6 ? (rr < 0.5 ? 4 : 3) : l > 0.15 ? 3 : l > -0.35 ? 2 : 1;
      if (rr < 0.05) i = Math.max(1, i - 1);
      let c = pal2[i];
      if (veios) { // lava escorrendo por dentro da crosta
        const v = Math.abs(ruido(x / 3, y / 4, semente + 21) - 0.5);
        if (v < 0.022) c = LAVA[v < 0.01 ? 2 : 1];
        else if (v < 0.04) c = LAVA[0];
      }
      t.pos(x, y, c);
    }
  }
}

// Tronco reto, com luz na esquerda e algumas marcas na casca
function tronco(t, cx, y0, y1, larg, p, semente = 0) {
  const x0 = Math.round(cx - larg / 2);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x < x0 + larg; x++) {
      if (t.cheio(x, y)) continue; // a copa fica na frente
      let c;
      if (x === x0 || x === x0 + larg - 1) c = p[0];
      else if (x === x0 + 1) c = p[3];
      else if (x >= x0 + larg - 2) c = p[1];
      else c = p[2];
      if (c !== p[0] && h(x, y, semente + 5) < 0.12) c = p[1];
      t.pos(x, y, c);
    }
  }
  return x0;
}

// Raízes saindo para os lados, na base do tronco
function raizes(t, cx, larg, p, semente = 0) {
  const base = t.h - 1, x0 = Math.round(cx - larg / 2), x1 = x0 + larg - 1;
  const n = 2 + Math.floor(h(1, 2, semente) * 2);
  for (let k = 0; k < n; k++) {
    for (const lado of [-1, 1]) {
      if (h(k, lado + 3, semente) < 0.3) continue;
      const comp = 3 + Math.floor(h(k, lado + 5, semente) * 4);
      let x = lado < 0 ? x0 : x1, y = base - 2 - k;
      for (let i = 0; i < comp; i++) {
        x += lado;
        if (i % 2 === 1 && y < base) y++;
        t.pos(x, y - 1, p[0]);
        t.pos(x, y, i < 2 ? p[2] : p[1]);
        t.pos(x, y + 1, p[0]);
      }
      t.pos(x + lado, y, p[0]);
    }
  }
  // a base do tronco se abre um pouco
  t.pos(x0 - 1, base, p[1]); t.pos(x1 + 1, base, p[1]);
  t.pos(x0 - 1, base - 1, p[0]); t.pos(x1 + 1, base - 1, p[0]);
}

// Buraco no tronco (toca de esquilo / ninho de pica-pau)
function buraco(t, x, y, p) {
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]) t.pos(x + dx, y + dy, TOCA[dy === 0 ? 1 : 0]);
  for (const [dx, dy] of [[-1, 0], [2, 0], [-1, 1], [2, 1], [-1, 2], [2, 2], [0, -1], [1, -1]]) t.pos(x + dx, y + dy, p[0]);
  t.pos(x, y + 3, p[3]); t.pos(x + 1, y + 3, p[3]);
}

// Galhos secos (linhas que se dividem)
function galho(t, x, y, ang, comp, grossura, p, semente, prof = 0) {
  for (let i = 0; i < comp; i++) {
    x += Math.cos(ang); y += Math.sin(ang);
    t.pos(x, y, grossura > 1 ? p[2] : p[1]);
    if (grossura > 1) t.pos(x + 1, y, p[1]);
  }
  if (prof < 2) {
    const n = 2;
    for (let k = 0; k < n; k++) {
      const a = ang + (k ? 1 : -1) * (0.45 + h(prof, k, semente) * 0.4);
      galho(t, x, y, a, Math.max(2, Math.round(comp * 0.6)), 1, p, semente + k * 7, prof + 1);
    }
  }
}

// Pinheiro em camadas, com neve opcional nas bordas de cima de cada camada
function pinheiro(t, cx, topo, base, p, { camadas = 4, larg = 7, neve = 0, semente = 0 } = {}) {
  const altura = base - topo, passo = altura / (camadas + 0.5);
  const camadasY = [];
  for (let k = 0; k < camadas; k++) { // cada "andar" começa estreito e abre embaixo, como um degrau
    const y0 = Math.round(topo + k * passo), y1 = Math.round(topo + (k + 1.5) * passo);
    const hw = larg * (0.4 + 0.6 * ((k + 1) / camadas));
    camadasY.push([y0, y1, hw, k === 0 ? 0 : hw * 0.3]);
  }
  const naCamada = (k, x, y) => {
    const [y0, y1, hw, hw0] = camadasY[k];
    const fim = y1 - ((x + k) % 2); // borda de baixo serrilhada (pontas dos galhos)
    return y >= y0 && y <= fim && Math.abs(x + 0.5 - cx) <= hw0 + ((y - y0 + 1) / (y1 - y0 + 1)) * (hw - hw0) + 0.5;
  };
  const dentro = (x, y) => camadasY.some((_, k) => naCamada(k, x, y));
  // sombra que cada andar faz no andar de baixo
  const sombra = (x, y) => camadasY.some((_, k) => k > 0 && naCamada(k, x, y) && !naCamada(k - 1, x, y)
    && (naCamada(k - 1, x, y - 1) || naCamada(k - 1, x, y - 2)));
  for (let y = 0; y < t.h; y++) {
    for (let x = 0; x < t.w; x++) {
      if (!dentro(x, y)) continue;
      const borda = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || !dentro(x, y + 1);
      const topoCamada = !dentro(x, y - 1) || (neve > 0.6 && !dentro(x, y - 2));
      const luz = x + 0.5 < cx;
      const r = h(x, y, semente);
      // neve acumulada em cima de cada andar (mais no lado da luz)
      const k = camadasY.findIndex((_, i) => naCamada(i, x, y));
      const [, y1, hw] = camadasY[k];
      const encosta = !dentro(x, y - 1) || !dentro(x, y - 2) || !dentro(x - 1, y - 1) || !dentro(x + 1, y - 1);
      const ponta = y >= y1 - 2 && Math.abs(x + 0.5 - cx) > hw * 0.45; // pontas dos galhos
      const temNeve = neve > 0 && !sombra(x, y) && ((encosta && r < neve * (luz ? 1.2 : 0.85))
        || (ponta && r < neve * (luz ? 0.9 : 0.6)));
      if (temNeve) { t.pos(x, y, borda ? NEVE[1] : r < 0.15 ? NEVE[2] : NEVE[luz ? 3 : 2]); continue; }
      if (borda) { t.pos(x, y, p[0]); continue; }
      if (sombra(x, y)) { t.pos(x, y, naCamada(0, x, y - 1) || r < 0.5 ? p[0] : p[1]); continue; }
      let i = luz ? 3 : x + 0.5 > cx + 1.5 ? 1 : 2;
      if (topoCamada && luz) i = 4;
      if (r < 0.08) i = Math.max(1, i - 1);
      t.pos(x, y, p[i]);
    }
  }
}

// ---------- Árvores prontas ----------
function bolhasRedondas(cx, cy, rx, ry, semente, n = 7) {
  const lista = [[cx, cy, Math.min(rx, ry) * 0.92]];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + h(i, 0, semente) * 0.6;
    const d = 0.55 + h(i, 1, semente) * 0.2;
    lista.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, Math.min(rx, ry) * (0.42 + h(i, 2, semente) * 0.15)]);
  }
  return lista;
}

function redonda({ w = 16, hh = 18, copaP = COPA.campo, troncoP = TRONCO.normal, semente = 0, mescla = null, larguraTronco = 4,
  raiz = false, toca = false, veios = null, rx, ry, cy, extra } = {}) {
  const t = new Tela(w, hh), cx = w / 2;
  rx ??= w / 2 - 1; ry ??= hh * 0.34; cy ??= ry + 1;
  copa(t, bolhasRedondas(cx, cy, rx, ry, semente), copaP, { semente, mescla, veios });
  let fimCopa = 0;
  for (let y = 0; y < hh; y++) if (t.cheio(Math.floor(cx), y)) fimCopa = y;
  const yTronco = Math.round(cy + ry * 0.55);
  const x0 = tronco(t, cx + 0.5, yTronco, hh - 1, larguraTronco, troncoP, semente);
  if (raiz) raizes(t, cx + 0.5, larguraTronco, troncoP, semente);
  extra?.(t, x0);
  if (!toca) return t.canvas();
  const ty = fimCopa + 3, tx = x0 + Math.floor(larguraTronco / 2) - 1;
  buraco(t, tx, ty, troncoP);
  const c = t.canvas();
  c.toca = { x: tx + 1, y: ty + 1 }; // centro do buraco, relativo ao canvas
  return c;
}

function pinheiroArvore({ w = 16, hh = 19, copaP = COPA.pinheiro, troncoP = TRONCO.normal, neve = 0, semente = 0, camadas = 4, larg } = {}) {
  const t = new Tela(w, hh), cx = w / 2;
  pinheiro(t, cx, 0, hh - 3, copaP, { camadas, larg: larg ?? w / 2 - 1, neve, semente });
  tronco(t, cx + 0.5, hh - 4, hh - 1, 2 + (w > 18 ? 1 : 0), troncoP, semente);
  return t.canvas();
}

function palmeira(semente = 0, grande = false) {
  const w = grande ? 22 : 18, hh = grande ? 30 : 24;
  const t = new Tela(w, hh), p = COPA.palmeira, tp = TRONCO.palmeira;
  const curva = (h(1, 1, semente) - 0.5) * 6;
  const topoY = 6, cx0 = w / 2;
  const xDe = (y) => cx0 + curva * ((hh - 1 - y) / (hh - 1 - topoY)) ** 2;
  // folhas (arcos caindo para os lados)
  const topoX = xDe(topoY);
  const folhas = [];
  for (let k = 0; k < 6; k++) folhas.push(-Math.PI + (k / 5) * Math.PI + (h(k, 3, semente) - 0.5) * 0.3);
  for (const a of folhas) {
    const comp = (grande ? 10 : 8) + h(a * 10, 4, semente) * 2;
    for (let i = 0; i <= comp; i++) {
      const x = topoX + Math.cos(a) * i, y = topoY + Math.sin(a) * i * 0.55 + (i * i) / (comp * 1.6);
      t.pos(x, y - 1, p[0]); t.pos(x, y + 1, p[0]);
      t.pos(x, y, i < 3 ? p[3] : i < comp - 2 ? p[2] : p[1]);
      if (i % 2 === 0 && i > 2) t.pos(x, y + 2, p[1]);
    }
  }
  // tronco com anéis
  for (let y = topoY + 1; y < hh; y++) {
    const x = Math.round(xDe(y));
    t.pos(x - 2, y, tp[0]); t.pos(x + 1, y, tp[0]);
    t.pos(x - 1, y, y % 3 === 0 ? tp[1] : tp[3]); t.pos(x, y, y % 3 === 0 ? tp[0] : tp[2]);
  }
  // cocos
  t.pos(topoX - 1, topoY + 1, rgb("#5a3a1a")); t.pos(topoX, topoY + 2, rgb("#7a5228")); t.pos(topoX + 1, topoY + 1, rgb("#5a3a1a"));
  return t.canvas();
}

function seca(semente = 0, { troncoP = TRONCO.seco, w = 16, hh = 20, brasas = false, folhas = true } = {}) {
  const t = new Tela(w, hh), cx = w / 2;
  galho(t, cx, hh - 1, -Math.PI / 2 + (h(0, 0, semente) - 0.5) * 0.3, Math.round(hh * 0.45), 2, troncoP, semente);
  tronco(t, cx + 0.5, Math.round(hh * 0.55), hh - 1, 3, troncoP, semente);
  if (brasas) for (let i = 0; i < 4; i++) t.pos(cx - 1 + Math.floor(h(i, 7, semente) * 3), hh - 3 - Math.floor(h(i, 8, semente) * hh * 0.4), LAVA[Math.floor(h(i, 9, semente) * 2)]);
  if (folhas && !brasas) for (let i = 0; i < 5; i++) t.pos(2 + h(i, 5, semente) * (w - 4), 2 + h(i, 6, semente) * hh * 0.4, rgb(["#b8862a", "#8a6a2a"][i % 2]));
  // cinzas/terra na base
  t.pos(cx - 2, hh - 1, troncoP[1]); t.pos(cx + 2, hh - 1, troncoP[1]);
  return t.canvas();
}

// Pontinhos de luz na copa das árvores espirituais (o mapa faz eles piscarem)
function brilhos(semente, n) {
  return (t) => {
    const luz = [];
    for (let i = 0; i < n * 6 && luz.length < n; i++) {
      const x = Math.floor(h(i, 30, semente) * t.w), y = Math.floor(h(i, 31, semente) * t.h * 0.6);
      if (!t.cheio(x, y) || !t.cheio(x, y + 1) || !t.cheio(x - 1, y)) continue;
      t.pos(x, y, rgb("#e8ffff"));
      luz.push([x, y]);
    }
    t.luzes = luz;
  };
}

function espiritual(semente, opc = {}) {
  let luzes = [];
  const extra = brilhos(semente + 1, opc.luzes ?? 4);
  const c = redonda({ troncoP: TRONCO.prata, semente, ...opc, extra: (t) => { extra(t); luzes = t.luzes; } });
  c.luzes = luzes;
  return c;
}

// Árvores mortas das Terras Demoníacas: galhos tortos de obsidiana com brasas
function morta(semente, grande = false) {
  return seca(semente, { troncoP: TRONCO.obsidiana, brasas: true, w: grande ? 22 : 16, hh: grande ? 30 : 22 });
}

// ---------- Catálogo ----------
export function criarArvores() {
  const v = (n, f) => Array.from({ length: n }, (_, i) => f(i * 13 + 7));
  return {
    // árvores velhas, mais altas, com raízes; algumas com toca (Sombria) ou ninho de pica-pau (campo)
    velha: v(2, (s) => redonda({ w: 22, hh: 30, copaP: COPA.campoVelha, troncoP: TRONCO.normal, semente: s, larguraTronco: 5, raiz: true, ry: 9, rx: 10 })),
    velhaNinho: v(2, (s) => redonda({ w: 22, hh: 30, copaP: COPA.campoVelha, troncoP: TRONCO.normal, semente: s + 50, larguraTronco: 5, raiz: true, ry: 9, rx: 10, toca: true })),
    velhaSombria: v(2, (s) => redonda({ w: 22, hh: 31, copaP: COPA.sombriaVelha, troncoP: TRONCO.escuro, semente: s + 90, larguraTronco: 5, raiz: true, ry: 9, rx: 10 })),
    velhaToca: v(2, (s) => redonda({ w: 22, hh: 31, copaP: COPA.sombriaVelha, troncoP: TRONCO.escuro, semente: s + 130, larguraTronco: 5, raiz: true, ry: 9, rx: 10, toca: true })),

    // híbridas da transição entre as matas e perto do gelo
    redondaEscura: v(2, (s) => redonda({ copaP: COPA.hibrida, semente: s + 170 })),
    pinheiroClaro: v(2, (s) => pinheiroArvore({ copaP: COPA.pinheiroClaro, semente: s + 210 })),
    robusta: v(2, (s) => redonda({ w: 20, hh: 23, copaP: COPA.campo, mescla: COPA.sombria, semente: s + 250, larguraTronco: 5, rx: 9, ry: 8, raiz: true })),
    pinheiroPoucaNeve: v(2, (s) => pinheiroArvore({ copaP: COPA.pinheiroNeve, neve: 0.35, semente: s + 290 })),

    // deserto e vulcão
    palmeira: v(3, (s) => palmeira(s + 330)),
    seca: v(2, (s) => seca(s + 370)),
    queimada: v(3, (s) => seca(s + 410, { troncoP: TRONCO.queimado, brasas: true, hh: 22 })),
    rochaVulcanica: v(2, (s) => redonda({ copaP: COPA.rocha, troncoP: TRONCO.rocha, semente: s + 450, rx: 7, ry: 6 })),
    lavaEndurecida: v(2, (s) => redonda({ copaP: COPA.crosta, troncoP: TRONCO.rocha, semente: s + 490, veios: true })),

    // Floresta Espiritual e Terras Demoníacas (Parte 9)
    espiritual: [
      ...v(2, (s) => espiritual(s + 900, { copaP: COPA.espiritual })),
      espiritual(950, { copaP: COPA.espiritualVerde }),
      espiritual(963, { copaP: COPA.espiritualLilas }),
      espiritual(976, { w: 22, hh: 30, copaP: COPA.espiritual, larguraTronco: 5, raiz: true, rx: 10, ry: 9, luzes: 6 }),
    ],
    bordaEspiritual: [
      ...v(2, (s) => espiritual(s + 1000, { w: 26, hh: 32, copaP: COPA.espiritual, larguraTronco: 5, rx: 12, ry: 11, raiz: true, luzes: 5 })),
      espiritual(1040, { w: 26, hh: 32, copaP: COPA.espiritualLilas, larguraTronco: 5, rx: 12, ry: 11, raiz: true, luzes: 5 }),
    ],
    ancia: espiritual(1100, { w: 64, hh: 66, copaP: COPA.espiritual, mescla: COPA.espiritualLilas, larguraTronco: 12, raiz: true, rx: 30, ry: 22, cy: 24, luzes: 22 }),
    morta: [morta(1200), morta(1213), morta(1226, true)],
    bordaDemoniaca: [morta(1240, true), morta(1253, true),
      redonda({ w: 24, hh: 30, copaP: COPA.crosta, troncoP: TRONCO.obsidiana, semente: 1266, larguraTronco: 5, rx: 11, ry: 10, veios: true })],

    // Selva das Cachoeiras (Parte 10): copas largas e verde vivo
    tropical: [
      ...v(2, (s) => redonda({ w: 22, hh: 24, copaP: COPA.tropical, semente: s + 1300, rx: 10, ry: 7, larguraTronco: 3 })),
      redonda({ w: 20, hh: 26, copaP: COPA.tropicalEscura, mescla: COPA.tropical, semente: 1340, rx: 9, ry: 8, raiz: true }),
      palmeira(1353),
    ],
    bordaTropical: [
      ...v(2, (s) => redonda({ w: 28, hh: 32, copaP: COPA.tropicalEscura, mescla: COPA.tropical, semente: s + 1370, rx: 13, ry: 10, larguraTronco: 5, raiz: true })),
      palmeira(1400, true),
    ],

    // borda do mapa: árvores grandes formando a mata fechada
    bordaCampo: [
      ...v(2, (s) => redonda({ w: 26, hh: 32, copaP: COPA.campoVelha, semente: s + 530, larguraTronco: 5, rx: 12, ry: 11, raiz: true })),
      pinheiroArvore({ w: 22, hh: 32, copaP: COPA.pinheiro, semente: 560, camadas: 5 }),
    ],
    bordaSombria: [
      ...v(2, (s) => pinheiroArvore({ w: 22, hh: 33, copaP: COPA.sombria, troncoP: TRONCO.escuro, semente: s + 600, camadas: 5 })),
      ...v(2, (s) => redonda({ w: 26, hh: 32, copaP: COPA.sombriaVelha, troncoP: TRONCO.escuro, semente: s + 640, larguraTronco: 5, rx: 12, ry: 11, raiz: true })),
    ],
    bordaNeve: v(3, (s) => pinheiroArvore({ w: 22, hh: 33, copaP: COPA.pinheiroNeve, neve: 0.9, semente: s + 680, camadas: 5 })),
    bordaDeserto: [palmeira(720, true), palmeira(733, true), seca(746, { w: 22, hh: 28 }), seca(759, { w: 22, hh: 28 })],
    bordaVulcao: [
      seca(790, { troncoP: TRONCO.queimado, brasas: true, w: 22, hh: 30 }),
      seca(803, { troncoP: TRONCO.queimado, brasas: true, w: 22, hh: 30 }),
      redonda({ w: 24, hh: 30, copaP: COPA.rocha, troncoP: TRONCO.rocha, semente: 816, larguraTronco: 5, rx: 11, ry: 10 }),
      redonda({ w: 24, hh: 30, copaP: COPA.crosta, troncoP: TRONCO.rocha, semente: 829, larguraTronco: 5, rx: 11, ry: 10, veios: true }),
    ],
  };
}

// Musgo e raízes nas pedrinhas dos campos (usado pelo gerador de montanhas do mapa)
// musgo: verde puxado para o amarelo (não se confunde com a grama em volta)
export const MUSGO = { claro: pal("#5a7a28", "#7a9a34", "#a2be4c"), escuro: pal("#33502a", "#4a6a30", "#66883c") };
export const RAIZ = TRONCO.normal;
export { MUSGO_CORES };
