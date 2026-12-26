// Os elementos dos Bestiais: chamas e trevas (labaredas), vento e a serpente, rochas e o urso de pedra, energia difusa.
// Cada efeito tem duas metades: a que fica atrás do personagem e a que fica na frente dele.
import { Camada, medida, parte, paraCanvas } from "./pincel.js";

const TAU = Math.PI * 2;
const suave = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const sorte = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

// Cor das pedras e do que solta do chão em cada terreno (letra do mapa): [contorno, sombra, meio, luz, soltos]
const MARROM = ["#2f1d12", "#5e3f28", "#8a6240", "#b98d60", "#6fae4a"];
const NEVE = ["#33465c", "#6d8aa6", "#a3bfd6", "#e6f3fb", "#ffffff"], AREIA = ["#5a3a18", "#9a6c34", "#cf9f58", "#f0cf8c", "#f4dc9c"];
const BASALTO = ["#120d12", "#2e262c", "#4d4249", "#7b6c70", "#ff7a2a"], CINZA = ["#22242c", "#4c5160", "#7a8092", "#b0b6c4", "#c9ced8"];
const ESPIRITO = ["#0f3038", "#2b6670", "#4d9aa0", "#9ee0dc", "#b8fff2"], VERMELHA = ["#2c0f0c", "#5e261d", "#924033", "#c86e52", "#ff9a5a"];
const CHAO = { N: NEVE, D: AREIA, d: AREIA, V: BASALTO, L: BASALTO, Q: BASALTO, K: BASALTO, k: BASALTO, U: BASALTO, ",": BASALTO, J: VERMELHA, E: ESPIRITO, A: ESPIRITO,
  P: CINZA, I: CINZA, i: CINZA, c: CINZA, o: CINZA, v: CINZA, R: CINZA, "^": CINZA };
const doChao = (tile) => CHAO[tile] ?? MARROM;

// ---------- labaredas ----------
// Saem do corpo. Do Yanjiro são de fogo, nas cores das pontas do cabelo; do Sanjo, de trevas.
const CORES_FOGO = [["#8a4fd6", "#e0383e", "#f7ca38"], ["#e0383e", "#ff8a2c", "#fff0a0"], ["#5a3096", "#8a4fd6", "#ff6a4a"]];
const CORES_TREVAS = [["#0b0812", "#1d1430", "#3b2766"], ["#120c1e", "#2c1c4e", "#6a45b0"], ["#050308", "#150e22", "#2a1b4a"]];
function chamas(ctx, cx, base, t, f, atras, cores = CORES_FOGO) {
  const n = atras ? 46 : 9;
  for (let i = 0; i < n; i++) {
    const a = Math.sin(i * 12.9898 + (atras ? 0 : 5)) * 43758.5453, r = a - Math.floor(a), b = Math.sin(i * 78.233) * 12543.123, q = b - Math.floor(b);
    const vida = (t * (0.6 + r * 0.5) + q) % 1, u0 = ((i + 0.5) / n) * 2 - 1, lado = u0 * (atras ? 31 : 19); // nascem em volta do corpo todo
    const y0 = atras ? base - 2 - r * 62 * (1 - Math.abs(u0) * 0.35) : base - 1 - r * 8;
    const cresce = Math.sin(Math.min(1, vida * 1.15 + 0.08) * Math.PI), s = cresce * (atras ? 15 : 6) * (0.65 + r * 0.55) * f;
    if (s < 1.5) continue;
    const x = cx + lado * (1 + vida * 0.15) + Math.sin(t * 5 + i * 1.7) * 2.5 * vida, y = y0 - vida * (atras ? 34 : 14);
    cores[i % 3].forEach((cor, k) => { // três camadas; cada tira é uma linha de pixels da labareda
      const m = s * (1 - k * 0.3), h = m * 2.7;
      ctx.fillStyle = cor;
      ctx.globalAlpha = Math.min(1, f * 1.3);
      for (let j = 0; j < h; j += 2) {
        const u = j / h, larg = Math.round(m * 0.72 * Math.min(1, 0.55 + u * 2) * (1 - u) ** 0.75), torce = Math.round(Math.sin(t * 9 + i + u * 3.6) * u * m * 0.55);
        if (larg > 0) ctx.fillRect(Math.round(x) + torce - larg, Math.round(y + m * 0.5 - k) - j, larg * 2, 2);
      }
    });
  }
  ctx.globalAlpha = 1;
}

function clarao(ctx, x, y, raio, partes) { // luz em volta do corpo; partes: [onde, "r,g,b", força]
  const g = ctx.createRadialGradient(x, y - 30, 4, x, y - 30, raio);
  for (const [k, cor, a] of partes) g.addColorStop(k, `rgba(${cor},${a})`);
  ctx.fillStyle = g; ctx.fillRect(x - raio, y - 30 - raio, raio * 2, raio * 2);
}
function trevas(ctx, x, y, t, f, atras) {
  if (atras) {
    clarao(ctx, x, y, 118, [[0, "8,4,18", 0.72 * f], [0.4, "16,8,34", 0.46 * f], [0.7, "24,12,48", 0.17 * f], [1, "24,12,48", 0]]);
    for (let j = -9; j <= 9; j++) { // a sombra dele cresce no chão, com a borda se mexendo
      const w = Math.sqrt(1 - (j / 10) ** 2) * 66 * f + Math.sin(t * 3 + j * 1.9) * 5 * f;
      ctx.fillStyle = Math.abs(j) > 6 ? "#1d1430" : "#0b0812"; ctx.globalAlpha = 0.8 * f;
      ctx.fillRect(Math.round(x - w), y - 2 + j * 2, Math.round(w * 2), 2);
    }
    ctx.globalAlpha = 1;
  }
  chamas(ctx, x, y, t * 0.62, f, atras, CORES_TREVAS);
}

// ---------- folhas prontas: serpente, rochas e urso são desenhados 14 vezes por segundo ----------
const telas = {}, ACHATA = 0.85; // altura dos seres na tela, igual para todos os personagens
function folha(ctx, chave, q, x, y, f, [w, h, x0, pe], desenha) {
  const s = (telas[chave] ??= {});
  if (s.q !== q) { medida(1, ACHATA); const c = new Camada(w, h, x0, pe); desenha(c); s.c = paraCanvas(c, s.c); s.q = q; }
  ctx.globalAlpha = Math.min(1, f * 1.4); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.c, Math.round(x) - x0, Math.round(y) - pe);
  ctx.globalAlpha = 1;
}

// ---------- vento (Aeshren) ----------
const VERDES = ["#14532d", "#23803f", "#4fbf68", "#a8f0a8", "#eafff0"];
// fitas de vento girando em volta dele, mais largas no alto
function fitas(ctx, x, y, t, f, atras, n = 13) {
  for (let i = 0; i < n; i++) {
    const alt = ((i + 0.5) / n + t * 0.05) % 1, raio = (25 + alt * 27 + sorte(i, 1) * 9) * (0.55 + 0.45 * f), ini = t * (3.4 + sorte(i, 2) * 2.2) + sorte(i, 3) * TAU, comp = 1.5 + sorte(i, 4) * 1.5;
    const some = Math.min(1, alt * 7, (1 - alt) * 7), cy = y - 4 - alt * 112 * (0.4 + 0.6 * f), passos = Math.ceil((comp * raio) / 2);
    for (let k = 0; k <= passos; k++) {
      const u = k / passos, a = ini + u * comp, s = Math.sin(a);
      if (s < 0 !== atras) continue;
      const g = Math.sin(u * Math.PI) ** 0.7 * (2.2 + sorte(i, 5) * 2.6), X = Math.round(x + Math.cos(a) * raio), Y = Math.round(cy + s * raio * 0.27 - u * 5);
      if (g < 0.8 || (!atras && Y < y - 60 && Y > y - 92 && Math.abs(X - x) < 15)) continue; // não passa na frente do rosto
      ctx.globalAlpha = f * some * (atras ? 0.75 : 0.9);
      ctx.fillStyle = VERDES[atras ? 0 : 1]; ctx.fillRect(X - 1, Y - 1, 3, Math.round(g) + 2);
      ctx.fillStyle = VERDES[(atras ? 1 : 2) + (i % 2)]; ctx.fillRect(X - 1, Y, 3, Math.max(1, Math.round(g)));
      if (u > 0.45 && g > 2) { ctx.fillStyle = VERDES[4]; ctx.fillRect(X, Y, 2, 1); }
    }
  }
  ctx.globalAlpha = 1;
}
function vento(ctx, x, y, t, f, atras, tile) {
  if (atras) clarao(ctx, x, y, 96, [[0, "110,230,140", 0.3 * f], [0.6, "40,140,80", 0.14 * f], [1, "40,140,80", 0]]);
  fitas(ctx, x, y, t, f, atras);
  for (let i = 0; i < 22; i++) { // folhas e poeira do chão, levadas pelo vento
    const v = (t * (0.24 + sorte(i, 6) * 0.2) + sorte(i, 7)) % 1, a = t * 4.4 + sorte(i, 8) * TAU, s = Math.sin(a), r = 30 + v * 34;
    if (s < 0 !== atras) continue;
    ctx.globalAlpha = f * Math.min(1, v * 6, (1 - v) * 4); ctx.fillStyle = i % 3 ? doChao(tile)[4] : VERDES[3];
    const vira = Math.sin(t * 11 + i) > 0; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 3 - v * 108 + s * r * 0.27), vira ? 4 : 2, vira ? 2 : 3);
  }
  ctx.globalAlpha = 1;
}

// Serpente do olhar tríplice: sobe do chão enrolada nele e fica de guarda por cima do ombro
const COBRA = { linha: "#0a2a1c", escuro: "#14532d", meio: "#2b9550", claro: "#6fd47e", brilho: "#d2ffcf" };
function serpente(ctx, x, y, t, f, atras) {
  if (atras) clarao(ctx, x, y, 104, [[0, "120,240,150", 0.26 * f], [0.6, "30,120,70", 0.16 * f], [1, "30,120,70", 0]]);
  fitas(ctx, x, y, t, f * 0.55, atras, 5);
  folha(ctx, `cobra${atras}`, Math.floor(t * 14), x, y, f, [150, 176, 75, 160], (c) => {
    const VOLTAS = 2, q = suave(t / 2.4), sai = suave((t - 8.6) / 1.4), topo = q * (1 - sai * 0.9), N = 170;
    const em = (s) => { // s: 0 rabo, 1 pescoço. Passa pela frente nas pernas e na cintura e por trás da cabeça: o rosto dele fica livre
      const a = s * VOLTAS * TAU + Math.sin(t * 1.1) * 0.1, r = 35 - s * 6 + Math.sin(s * 15 - t * 3) * 1.6;
      return [Math.cos(a) * r, -5 - s ** 1.5 * 86 + Math.sin(a) * r * 0.27 + Math.sin(s * 19 - t * 3.4) * 1.2, Math.sin(a)];
    };
    const grosso = (s) => Math.min(7.6, 1.2 + s * 20) * (s > 0.86 ? 1 - (s - 0.86) * 1.3 : 1);
    parte(c, COBRA.linha, (k) => {
      for (let i = 0; i <= N * topo; i++) {
        const s = i / N, [X, Y, z] = em(s), r = grosso(s);
        if (z < 0 !== atras) continue;
        k.el(COBRA.escuro, X, Y, r, r);
        k.el(i % 9 < 5 ? COBRA.meio : "#237f44", X, Y - r * 0.16, r * 0.86, r * 0.78);
        k.el(i % 9 < 5 ? COBRA.claro : COBRA.meio, X, Y - r * 0.42, r * 0.6, r * 0.38);
        if (i % 9 === 2 && r > 4) k.el(COBRA.brilho, X, Y - r * 0.5, 1.2, 1);
      }
    });
    if (atras || topo < 0.12) return;
    // a cabeça anda na frente do corpo; no alto ela se estica para o lado e encara quem chega perto
    const [px, py, pz] = em(topo), alto = suave((topo - 0.9) / 0.1), bal = Math.sin(t * 1.7) * 2;
    if (pz < -0.2 && alto === 0) return;
    const hx = px + (34 + bal - px) * alto, hy = py + (-113 + Math.sin(t * 2.3) * 1.5 - py) * alto;
    if (alto > 0) parte(c, COBRA.linha, (k) => { // pescoço em S
      for (let i = 0; i <= 26; i++) {
        const u = i / 26, v = 1 - u, X = v * v * px + 2 * u * v * (px + 22) + u * u * hx, Y = v * v * py + 2 * u * v * (py - 2) + u * u * hy, r = 6.2 - Math.sin(u * Math.PI) * 0.6;
        k.el(COBRA.escuro, X, Y, r, r); k.el(i % 7 < 4 ? COBRA.meio : "#237f44", X - 0.8, Y - 0.8, r * 0.84, r * 0.8); k.el(COBRA.claro, X - 1.8, Y - 2, r * 0.4, r * 0.36);
      }
    });
    const lingua = t * 1.3 % 1 < 0.35;
    if (lingua) { const l = 5 + Math.sin(t * 40) * 1.5; c.traco("#ff5a6e", [[hx, hy + 8], [hx, hy + 9 + l]], false); c.traco("#ff5a6e", [[hx, hy + 9 + l], [hx - 2.4, hy + 12 + l]], false); c.traco("#ff5a6e", [[hx, hy + 9 + l], [hx + 2.4, hy + 12 + l]], false); }
    parte(c, COBRA.linha, (k) => { // cabeça de frente
      const p = (l) => l.map(([a, b]) => [a + hx, b + hy]);
      k.forma(COBRA.meio, p([[0, -11], [8, -8.6], [12.4, -1.6], [8.6, 5], [4.6, 9.4], [0, 10.6], [-4.6, 9.4], [-8.6, 5], [-12.4, -1.6], [-8, -8.6]]));
      k.som(COBRA.escuro, p([[13, -3], [8, 3], [4, 8], [0, 8.6], [-4, 8], [-8, 3], [-13, -3], [-13, 12], [13, 12]]));
      k.som(COBRA.claro, p([[0, -10], [5.4, -8], [3.4, -2], [0, 5], [-3.4, -2], [-5.4, -8]]));
      k.traco(COBRA.linha, p([[-7.4, 5], [-3, 7.4], [0, 7.8], [3, 7.4], [7.4, 5]]));
      for (const s of [-1, 1]) { k.ponto(COBRA.linha, hx + s * 1.8 - 0.5, hy + 4, 1, 1); k.traco(COBRA.brilho, p([[s * 5, -8.6], [s * 8.4, -5.6]])); }
      const pisca = t % 3.1 < 0.12;
      for (const [a, b, r] of [[-6.2, -1.2, 3], [6.2, -1.2, 3], [0, -5.6, 2.7]]) { // os três olhos
        k.el(COBRA.linha, hx + a, hy + b, r + 0.9, r + 0.5);
        if (pisca) continue;
        k.el("#ffd84a", hx + a, hy + b, r, r - 0.3); k.el("#fff8c0", hx + a - 0.8, hy + b - 0.8, 1, 0.9); k.ponto("#1a0d04", hx + a - 0.5, hy + b - 2, 1, 4);
      }
    });
  });
}

// Dragão de escuridão (Sanjo): corpo comprido e robusto. Surge da sombra atrás dele e se põe ao seu flanco
const SOMBRA = { linha: "#5a3aa0", escuro: "#07050d", meio: "#1f1636", claro: "#46337a", brilho: "#7a58c8" };
const ATRAS = [[-6, 6], [-34, -14], [30, -46], [-30, -80], [20, -112], [0, -140]], FLANCO = [[-82, -40], [-58, -8], [-14, -16], [42, -8], [78, -44], [62, -92]];
function dragao(ctx, x, y, t, f, atras) {
  if (!atras) return;
  const nasce = suave((t - 0.5) / 2.2), lado = suave((t - 3.6) / 1.8), some = suave((t - 9.3) / 1.5), fundo = (1 - nasce + some) * 165;
  clarao(ctx, x, y, 118, [[0, "8,4,18", 0.5 * f], [0.5, "24,12,48", 0.3 * f], [1, "24,12,48", 0]]);
  for (let j = -7; j <= 7; j++) { // a sombra de onde ele sai
    const w = Math.sqrt(1 - (j / 8) ** 2) * (52 + lado * 34) * f + Math.sin(t * 3 + j * 1.9) * 4 * f;
    ctx.fillStyle = "#0b0812"; ctx.globalAlpha = 0.8 * f; ctx.fillRect(Math.round(x - w), y - 6 + j * 2, Math.round(w * 2), 2);
  }
  ctx.globalAlpha = 1;
  const pts = ATRAS.map(([a, b], i) => [a + (FLANCO[i][0] - a) * lado + Math.sin(t * 1.6 + i * 1.3) * 3, b + (FLANCO[i][1] - b) * lado + Math.cos(t * 1.3 + i) * 2 + fundo]);
  const em = (s) => { // curva que passa pelos pontos; s: 0 rabo, 1 cabeça
    const u = Math.min(0.9999, Math.max(0, s)) * 5, i = Math.floor(u), k = u - i, [a, b, c, d] = [-1, 0, 1, 2].map((n) => pts[Math.max(0, Math.min(5, i + n))]);
    return [0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * k + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * k * k + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * k ** 3));
  };
  const grosso = (s) => 2 + 11.5 * Math.min(1, s * 2.4) ** 0.8 * (s > 0.75 ? 1 - (s - 0.75) * 0.9 : 1);
  folha(ctx, "dragao", Math.floor(t * 14), x, y, f, [230, 200, 115, 184], (c) => {
    const N = 150;
    parte(c, SOMBRA.linha, (k) => {
      for (let i = 0; i <= N; i++) {
        const s = i / N, [X, Y] = em(s), r = grosso(s);
        if (i % 7 === 0 && i > 4 && i < N - 6) { // espinhos das costas
          const [a, b] = em(s + 0.01), dx = a - X, dy = b - Y, L = Math.hypot(dx, dy) || 1, n = dx < 0 ? -1 : 1, nx = (dy / L) * n, ny = (-dx / L) * n, h = r + 5 + r * 0.35;
          k.poli(SOMBRA.brilho, [[X - (dx / L) * 4, Y - (dy / L) * 4], [X + (dx / L) * 4, Y + (dy / L) * 4], [X + nx * h - (dx / L) * 4, Y + ny * h - (dy / L) * 4]]);
        }
        k.el(SOMBRA.escuro, X, Y, r, r); k.el(SOMBRA.meio, X - r * 0.1, Y - r * 0.14, r * 0.84, r * 0.8);
        k.el(i % 6 < 3 ? SOMBRA.claro : "#2e2154", X - r * 0.15, Y - r * 0.4, r * 0.55, r * 0.4);
      }
    });
    const [hx, hy0] = em(1), hy = hy0 - 4, abre = suave((t - 5.6) / 0.4) * (1 - suave((t - 7.8) / 0.5)) * 7, p = (l, s = 1) => l.map(([a, b]) => [hx + a * s, hy + b]);
    for (const s of [-1, 1]) {
      parte(c, SOMBRA.linha, (k) => { k.poli(SOMBRA.meio, p([[8, -10], [15, -14], [27, -13 + Math.sin(t * 3) * 1.5], [19, -7], [28, -1], [18, 0], [24, 9], [11, 6]], s)); k.poli(SOMBRA.claro, p([[10, -9], [22, -12], [14, -5], [21, -1], [11, 2]], s), true); }); // juba
      parte(c, SOMBRA.linha, (k) => { k.poli(SOMBRA.brilho, p([[4, -12], [9, -11], [13, -20], [21, -28], [11, -25], [7, -19]], s)); k.poli(SOMBRA.claro, p([[4, -12], [7, -11], [10, -20], [18, -27], [11, -25], [7, -19]], s), true); }); // chifres
    }
    parte(c, SOMBRA.linha, (k) => {
      if (abre > 0.5) { k.poli(SOMBRA.meio, p([[-9, 8], [9, 8], [7, 15 + abre], [0, 18 + abre], [-7, 15 + abre]])); k.poli("#4a0a16", p([[-6, 8], [6, 8], [5, 13 + abre], [-5, 13 + abre]]), true); for (const s of [-1, 1]) k.poli("#e8e0f4", p([[3, 14 + abre], [6, 14 + abre], [5, 9 + abre]], s)); }
      k.forma(SOMBRA.meio, p([[0, -15], [9, -13], [14, -5], [11, 3], [9, 11], [4, 14], [-4, 14], [-9, 11], [-11, 3], [-14, -5], [-9, -13]]));
      k.som(SOMBRA.claro, p([[0, -14], [5, -11], [3.6, 0], [5, 9], [0, 11], [-5, 9], [-3.6, 0], [-5, -11]])); k.traco(SOMBRA.brilho, p([[0, -12], [0, 4]]));
      for (const s of [-1, 1]) {
        k.traco(SOMBRA.brilho, p([[2, -7], [8, -9.6], [12, -9]], s)); k.poli(SOMBRA.escuro, p([[2.6, 7], [5.4, 6], [5, 9], [3, 9]], s));
        k.poli("#e8e0f4", p([[4.6, 12], [7.8, 11], [6.6, 17]], s)); k.poli("#5a0610", p([[2, -3], [11, -8.4], [12, -3], [6, 0.4]], s));
        k.poli("#ff2836", p([[3.4, -3], [10.4, -7], [10.8, -3.4], [6, -0.6]], s)); k.ponto("#ffd0c8", hx + s * 7 - 1, hy - 4.4, 2, 2);
      }
      k.traco(SOMBRA.escuro, p([[-9, 10.6], [-4, 12], [4, 12], [9, 10.6]]));
    });
    for (const s of [-1, 1]) c.traco(SOMBRA.brilho, p([[7, 8], [15, 11 + Math.sin(t * 2.4) * 2], [22, 7 + Math.sin(t * 2.4 + 1) * 3], [28, 12 + Math.sin(t * 2.4 + 2) * 3]], s), false); // bigodes
    c.d.fill(0, (c.pe - 1) * c.w); // o resto do corpo ainda é sombra no chão
  });
  for (let i = 0; i < 34; i++) { // ele vai se desfazendo em fumaça
    const s = 0.08 + sorte(i, 51) * 0.88, [X, Y] = em(s), v = (t * (0.5 + sorte(i, 52) * 0.4) + sorte(i, 53)) % 1, g = Math.round((1 - v) * 7) + 1;
    if (Y > -4) continue;
    ctx.globalAlpha = f * (1 - v) * 0.75; ctx.fillStyle = i % 4 ? "#120c1e" : "#4a3288";
    ctx.fillRect(Math.round(x + X + (sorte(i, 54) - 0.5) * 22 + Math.sin(t * 2 + i) * 4 * v), Math.round(y + Y * ACHATA - grosso(s) * 0.7 - v * 24), g, g);
  }
  const [ox, oy0] = em(1), oy = oy0 * ACHATA; // brilho dos olhos
  if (oy < -20) { const g = ctx.createRadialGradient(x + ox, y + oy - 7, 1, x + ox, y + oy - 7, 26); g.addColorStop(0, `rgba(255,30,45,${0.4 * f})`); g.addColorStop(1, "rgba(255,30,45,0)"); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x + ox - 26, y + oy - 33, 52, 52); }
  ctx.globalAlpha = 1;
}

// ---------- pedra (Velkram) ----------
function pedra(c, x, y, r, semente, [linha, sombra, meio, luz], chao = null) { // chao: a parte abaixo dele ainda está enterrada
  const k = new Camada(c.w, c.h, c.x0, c.pe), n = 8, p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + sorte(semente, i) * 0.4, q = r * (0.78 + sorte(semente, i + 9) * 0.34); p.push([x + Math.cos(a) * q * 1.12, y + Math.sin(a) * q * 0.86]); }
  k.poli(meio, p);
  k.poli(sombra, [p[0], p[1], p[2], p[3], [x - r * 0.2, y + r * 0.2], [x + r * 0.35, y - r * 0.05]], true);
  k.poli(luz, [p[4], p[5], p[6], [x + r * 0.05, y - r * 0.4], [x - r * 0.4, y - r * 0.1]], true);
  k.traco(linha, [[x + r * 0.35, y - r * 0.05], [x + r * 0.1, y + r * 0.3], [x + r * 0.3, y + r * 0.65]]);
  k.contorno(linha);
  if (chao !== null) { const y0 = Math.max(0, Math.round(chao + c.pe)); k.d.fill(0, y0 * k.w); k.y1 = Math.min(k.y1, y0); }
  if (k.y1 >= k.y0) c.sobre(k);
}
function poeira(ctx, x, y, t, f, cor, raio, atras) {
  for (let i = 0; i < 18; i++) {
    const v = (t * 0.9 + sorte(i, 21)) % 1, a = sorte(i, 22) * TAU, s = Math.sin(a);
    if (s < 0 !== atras) continue;
    const g = Math.round(3 + v * 7); ctx.globalAlpha = f * (1 - v) * 0.6; ctx.fillStyle = cor;
    ctx.fillRect(Math.round(x + Math.cos(a) * raio * (0.7 + v * 0.5) - g / 2), Math.round(y - 2 + s * raio * 0.3 - v * 14), g, g * 0.7);
  }
  ctx.globalAlpha = 1;
}
// Rochas saem de baixo da terra e ficam flutuando em volta e por cima dele
function rochas(ctx, x, y, t, f, atras, tile) {
  const cor = doChao(tile), D = 10, N = 12, sobe = suave(t / 0.4) * (1 - suave((t - 2.6) / 0.6)), cai = suave((t - 8.7) / 0.35) * (1 - suave((t - 9.4) / 0.6));
  if (atras) { // rachaduras no chão
    ctx.globalAlpha = Math.min(1, t * 2, (D - t) * 1.6) * 0.85; ctx.fillStyle = cor[0];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; let X = x, Y = y - 2; for (let k = 0; k < 12 * suave(t / 0.9); k++) { X += Math.cos(a) * 5 + (sorte(i, k) - 0.5) * 5; Y += Math.sin(a) * 1.7 + (sorte(i, k + 30) - 0.5) * 2; ctx.fillRect(Math.round(X), Math.round(Y), 5, k < 6 ? 2 : 1); } }
    ctx.globalAlpha = 1;
  }
  poeira(ctx, x, y, t, Math.max(sobe, cai), cor[3], 50, atras);
  folha(ctx, `rochas${atras}`, Math.floor(t * 20) + (tile ?? ""), x, y, 1, [190, 190, 95, 165], (c) => {
    const l = [];
    for (let i = 0; i < N; i++) {
      const s0 = 0.3 + sorte(i, 11) * 1.5, q = suave((t - s0) / 1.7), fim = Math.max(0, (t - 8.3 - sorte(i, 12) * 0.35) / 0.55), alta = i % 3 === 0;
      const a = (i / N) * TAU + t * 0.42, r = alta ? 24 + sorte(i, 13) * 14 : 46 + sorte(i, 13) * 20, tam = alta ? 9 + sorte(i, 14) * 5 : 5.5 + sorte(i, 14) * 6;
      const alt = alta ? 124 + sorte(i, 15) * 14 : (34 + sorte(i, 15) * 60) * (1 - Math.max(0, Math.sin(a)) ** 2 * 0.55), solo = Math.sin(a) * r * 0.3; // onde ela sai do chão
      const h = Math.max(-tam * 1.6, -tam * 1.6 + (alt + tam * 1.6) * q + Math.sin(t * 2 + i) * 3 * q - fim * fim * (alt + tam * 3));
      if (h > -tam && Math.sin(a) < 0 === atras) l.push([solo, Math.cos(a) * r, h, tam, i]);
    }
    for (const [solo, X, h, tam, i] of l.sort((a, b) => a[0] - b[0])) {
      pedra(c, X, solo - h, tam, i + 3, cor, h < tam ? solo : null);
      if (h > 20 && t < 8.3) for (let k = 0; k < 2; k++) { const v = (t * 0.8 + sorte(i, 40 + k)) % 1; c.ponto(cor[2], X + (sorte(i, 44 + k) - 0.5) * tam, solo - h + tam + v * 16, 2, 2); } // farelo caindo
    }
  });
}

function raio(ctx, x0, y0, x1, y1, semente, f) { // relâmpago quebrado: halo, corpo e miolo
  const p = [], n = 7, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  for (let i = 0; i <= n; i++) { const u = i / n, d = i && i < n ? (sorte(semente, i) - 0.5) * L * 0.34 : 0; p.push([x0 + dx * u - (dy / L) * d, y0 + dy * u + (dx / L) * d]); }
  for (const [cor, g, a] of [["#3f7dff", 6, 0.35], ["#ffe25a", 3, 0.95], ["#ffffff", 1, 1]]) {
    ctx.fillStyle = cor; ctx.globalAlpha = a * f;
    for (let i = 0; i < n; i++) { const [ax, ay] = p[i], [bx, by] = p[i + 1], m = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) / Math.max(1, g / 2)); for (let k = 0; k <= m; k++) ctx.fillRect(Math.round(ax + ((bx - ax) * k) / m - g / 2), Math.round(ay + ((by - ay) * k) / m - g / 2), g, g); }
  }
  ctx.globalAlpha = 1;
}
// Urso de pedra: levanta do chão atrás dele, em pé, e ruge no meio dos raios
function urso(ctx, x, y, t, f, atras, tile) {
  const cor = doChao(tile), [linha, sombra, meio, luz] = cor, sobe = suave(t / 1.5), desce = suave((t - 8.2) / 1.2), q = sobe * (1 - desce);
  const ruge = suave((t - 2.2) / 0.4) * (1 - suave((t - 6.6) / 0.6)), treme = ruge * Math.sin(t * 46) * 1.2, mexe = Math.max(Math.sin(sobe * Math.PI), Math.sin(desce * Math.PI));
  poeira(ctx, x, y - (atras ? 6 : 0), t, mexe, luz, 62, atras);
  const pisca = Math.floor(t * 13);
  if (!atras) { for (let i = 0; i < 2; i++) if (ruge > 0.3 && sorte(pisca, 60 + i) > 0.55) { const s = i ? 1 : -1; raio(ctx, x + s * (58 + sorte(pisca, i) * 18), y - 88, x + s * (36 + sorte(pisca, i + 4) * 22), y + 2, pisca + i * 7, 0.9); } return; }
  clarao(ctx, x, y - 50, 120, [[0, "255,226,110", (0.12 + 0.16 * ruge * sorte(pisca, 50)) * q], [0.6, "80,130,255", 0.12 * q], [1, "80,130,255", 0]]);
  const chao = -9; // ele está um pouco atrás
  folha(ctx, "urso", Math.floor(t * 20) + (tile ?? ""), x + treme, y, 1, [184, 206, 92, 190], (c) => {
    const y0 = chao + (1 - q) * 176, resp = Math.sin(t * 2.4) * 1.2, br = ruge * 9;
    const p = (l, s = 1) => l.map(([a, b]) => [a * s, b + y0]);
    const placa = (k, l, s = 1) => k.poli(luz, p(l, s), true), racha = (k, l, s = 1) => k.traco(linha, p(l, s));
    for (const s of [-1, 1]) parte(c, linha, (k) => { // pernas
      k.poli(meio, p([[4, -52], [34, -58], [44, -34], [40, -10], [46, -4], [46, 2], [12, 2], [10, -12], [6, -30]], s));
      k.poli(sombra, p(s > 0 ? [[36, -58], [50, -30], [48, 4], [30, 2], [34, -20]] : [[2, -52], [14, -40], [18, -14], [20, 4], [6, 4]], s), true); placa(k, s > 0 ? [[12, -46], [24, -50], [26, -34], [16, -28]] : [[30, -52], [40, -34], [32, -28], [26, -42]], s);
      racha(k, [[12, -24], [24, -20], [30, -8]], s); for (const a of [18, 28, 38]) k.poli("#efe6d2", p([[a - 3, -1], [a + 3, -1], [a, 5]], s));
    });
    parte(c, linha, (k) => { // tronco em placas
      k.poli(meio, p([[-28, -128 - resp], [28, -128 - resp], [52, -112 - resp], [50, -84], [42, -58], [24, -44], [-24, -44], [-42, -58], [-50, -84], [-52, -112 - resp]]));
      k.poli(sombra, p([[28, -128], [56, -112], [52, -80], [42, -54], [20, -42], [28, -66], [34, -94]]), true); k.poli(sombra, p([[-46, -62], [-20, -56], [20, -56], [46, -62], [28, -40], [-28, -40]]), true);
      placa(k, [[-44, -112], [-26, -122], [-12, -112], [-20, -98], [-40, -96]]); placa(k, [[-2, -114], [16, -120], [26, -110], [14, -98], [0, -100]]); placa(k, [[-34, -86], [-16, -90], [-8, -76], [-22, -68]]);
      racha(k, [[-46, -92], [-22, -94], [-6, -104], [2, -92], [28, -92]]); racha(k, [[2, -92], [-4, -74], [6, -62], [2, -48]]); racha(k, [[-24, -66], [-8, -72]]); racha(k, [[28, -92], [36, -76]]);
    });
    for (const s of [-1, 1]) parte(c, linha, (k) => { // braços erguidos com as garras
      const m = [66 + br * 0.4, -124 - br * 1.6];
      k.poli(meio, p([[36, -124], [54, -118], [68, -98], [78, -108], [m[0] + 13, m[1] - 2], [m[0] - 10, m[1] - 6], [m[0] - 9, m[1] + 18], [58, -76], [44, -88]], s));
      k.poli(sombra, p(s > 0 ? [[66, -96], [80, -108], [84, m[1]], [92, -90], [56, -72], [52, -84]] : [[44, -88], [58, -76], [66, -86], [58, -94], [48, -104]], s), true); placa(k, [[42, -118], [54, -112], [58, -100], [46, -102]], s);
      racha(k, [[52, -90], [60, -96], [70, -94]], s);
      k.poli(meio, p([[m[0] - 13, m[1] + 6], [m[0] - 12, m[1] - 8], [m[0], m[1] - 13], [m[0] + 13, m[1] - 9], [m[0] + 15, m[1] + 5], [m[0], m[1] + 10]], s)); placa(k, [[m[0] - 9, m[1] - 6], [m[0], m[1] - 10], [m[0] + 4, m[1] - 3], [m[0] - 6, m[1]]], s);
      for (const a of [-9, -1, 7]) k.poli("#efe6d2", p([[m[0] + a - 3, m[1] - 9], [m[0] + a + 3, m[1] - 9], [m[0] + a - 1, m[1] - 20]], s));
    });
    const hy = -141 - ruge * 5 - resp, h = (l, s = 1) => l.map(([a, b]) => [a * s, b + y0 + hy]);
    for (const s of [-1, 1]) parte(c, linha, (k) => { k.poli(meio, h([[13, -14], [16, -26], [27, -25], [29, -12], [20, -6]], s)); k.poli(sombra, h([[17, -14], [19, -21], [25, -20], [25, -12]], s), true); }); // orelhas
    parte(c, linha, (k) => { // cabeça
      const abre = ruge * 15;
      k.poli(meio, h([[-18, -20], [0, -25], [18, -20], [27, -4], [24, 10], [15, 15 + abre], [0, 19 + abre], [-15, 15 + abre], [-24, 10], [-27, -4]]));
      k.poli(sombra, h([[18, -20], [30, -4], [26, 12], [14, 24 + abre], [0, 22 + abre], [10, 8], [16, -4]]), true); k.poli(luz, h([[-15, -17], [-2, -21], [2, -11], [-10, -7], [-20, -7]]), true);
      k.traco(linha, h([[4, -22], [8, -13], [4, -9]])); k.traco(linha, h([[-24, 2], [-17, 6]]));
      if (abre > 1) { // boca aberta com os dentes
        k.poli("#2a0c10", h([[-14, 7], [14, 7], [12, 12 + abre], [0, 15 + abre], [-12, 12 + abre]])); k.poli("#a03038", h([[-7, 9 + abre * 0.7], [7, 9 + abre * 0.7], [6, 13 + abre], [-6, 13 + abre]]));
        for (const s of [-1, 1]) { k.poli("#fff6e0", h([[6, 7], [12, 7], [9, 7 + Math.min(9, abre)]], s)); k.poli("#fff6e0", h([[5, 13 + abre], [10, 12 + abre], [8, 13 + abre * 0.4]], s)); k.poli("#fff6e0", h([[1, 7], [5, 7], [3, 11]], s)); }
      }
      k.poli(meio, h([[-12, -3], [12, -3], [15, 6], [9, 9], [-9, 9], [-15, 6]])); k.poli(luz, h([[-10, -2], [2, -2], [0, 3], [-11, 4]]), true); k.traco(linha, h([[-15, 7], [-9, 9], [9, 9], [15, 7]]));
      k.poli("#171015", h([[-6, -4], [6, -4], [3, 2], [-3, 2]])); // focinho
      for (const s of [-1, 1]) { k.poli("#171015", h([[6, -9], [17, -13], [18, -7], [9, -4]], s)); k.poli("#ffe25a", h([[8.4, -8], [15.4, -10.6], [15.6, -7.4], [10, -5.6]], s)); k.ponto("#ffffff", s * 12 - 1, hy + y0 - 9, 2, 2); }
    });
    { const l = Math.round(chao + c.pe) + 6; c.d.fill(0, l * c.w); } // o que ainda está debaixo da terra não aparece
  });
  if (q > 0.6) for (let i = 0; i < 5; i++) if (sorte(pisca, 70 + i) > (ruge > 0.3 ? 0.35 : 0.72)) { // raios rodeando o urso
    const a = sorte(pisca, 80 + i) * TAU, b = a + 0.7 + sorte(pisca, 90 + i) * 0.7, R = 74, cy = y - 92;
    raio(ctx, x + Math.cos(a) * R, cy + Math.sin(a) * R, x + Math.cos(b) * R, cy + Math.sin(b) * R, pisca + i * 13, 0.95);
  }
  if (ruge > 0.4) for (let i = 0; i < 3; i++) { // o rugido no ar
    const v = (t * 1.5 + i / 3) % 1, R = 24 + v * 70; ctx.fillStyle = "#fff6e0"; ctx.globalAlpha = (1 - v) * 0.45 * ruge;
    for (let a = 0; a < TAU; a += 3 / R) if (Math.sin(a * 9 + i * 2) > -0.3) ctx.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y - 136 + Math.sin(a) * R * 0.8), 2, 2);
  }
  ctx.globalAlpha = 1;
}

// ---------- energia difusa (Tharion) ----------
// Não tem forma certa: são manchas que se juntam e se separam. Cada ponto da tela soma a força das manchas perto dele.
const PRATA = [[44, 46, 58, 170], [84, 89, 106, 205], [128, 135, 154, 220], [178, 186, 204, 232], [236, 241, 250, 245]];
const campo = {};
function nevoa(ctx, chave, q, x, y, f, bolas, [w, h, x0, pe] = [130, 90, 65, 72]) { // 1 ponto = 2 pixels
  const s = (campo[chave] ??= { c: document.createElement("canvas") });
  if (s.q !== q) {
    s.q = q; s.c.width = w; s.c.height = h;
    const g = s.c.getContext("2d"), im = g.createImageData(w, h), v = new Float32Array(w * h);
    for (const [bx, by, r, achata = 1] of bolas) {
      const X = bx / 2 + x0, Y = by / 2 + pe, R = r / 2, R2 = R * 2.1, ya = Math.max(0, Math.floor(Y - R2 * achata)), yb = Math.min(h - 1, Math.ceil(Y + R2 * achata)), xa = Math.max(0, Math.floor(X - R2)), xb = Math.min(w - 1, Math.ceil(X + R2));
      for (let j = ya; j <= yb; j++) for (let i = xa; i <= xb; i++) { const d = ((i - X) ** 2 + ((j - Y) / achata) ** 2) / (R2 * R2); if (d < 1) v[j * w + i] += (1 - d) ** 2 * 1.5; }
    }
    for (let i = 0; i < v.length; i++) {
      if (v[i] < 0.42) continue;
      const X = i % w, Y = (i / w) | 0, m = Math.sin(X * 0.21 + Math.sin(Y * 0.17 + q * 0.09) * 2.4 + v[i] * 2.6 - q * 0.12); // veios de cinza e prata se misturando
      const n = v[i] < 0.56 ? 0 : m < -0.45 ? 1 : m < 0.25 ? 2 : m < 0.78 ? 3 : 4;
      im.data.set(PRATA[n], i * 4);
    }
    g.putImageData(im, 0, 0);
  }
  ctx.globalAlpha = f; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.c, Math.round(x) - x0 * 2, Math.round(y) - pe * 2, w * 2, h * 2);
  ctx.globalAlpha = 1;
}
function emana(t, n, atras, forca) { // manchas saindo do corpo e subindo, cada uma para um lado
  const l = [];
  for (let i = 0; i < n; i++) {
    const k = i + (atras ? 0 : 100), v = (t * (0.24 + sorte(k, 1) * 0.22) + sorte(k, 2)) % 1, lado = sorte(k, 3) * 2 - 1, vive = Math.sin(Math.min(1, v * 1.2) * Math.PI);
    const x = lado * (atras ? 24 : 15) * (1 + v * 0.9) + Math.sin(t * 2.1 + k * 2.4) * 11 * v, y = -(atras ? 6 + sorte(k, 4) * 76 : 2 + sorte(k, 4) * 16) - v * (atras ? 46 : 20);
    l.push([x, y, vive * (atras ? 9 + sorte(k, 5) * 10 : 4 + sorte(k, 5) * 4) * forca, 0.75 + Math.sin(t * 2.7 + k) * 0.35]);
  }
  return l;
}
function energia(ctx, x, y, t, f, atras) {
  if (atras) clarao(ctx, x, y, 98, [[0, "214,222,240", 0.36 * f], [0.6, "120,128,150", 0.16 * f], [1, "120,128,150", 0]]);
  nevoa(ctx, `energia${atras}`, Math.floor(t * 15), x, y, Math.min(1, f * 1.2) * (atras ? 0.95 : 0.8), emana(t, atras ? 30 : 8, atras, 0.4 + 0.6 * f));
}
// A energia mexe com o que está em volta (o chão ondula, tudo que está solto levanta) e depois se espalha por ele
function espalha(ctx, x, y, t, f, atras, tile) {
  const cor = doChao(tile), puxa = suave(t / 1.2), onda = Math.max(0, t - 4.4), solta = suave(onda / 0.5), fim = 1 - suave((t - 7.8) / 1.5), R = 20 + 96 * (1 - (1 - Math.min(1, onda / 2.6)) ** 2);
  if (atras) {
    clarao(ctx, x, y, 98, [[0, "214,222,240", 0.3 * f], [0.6, "120,128,150", 0.14 * f], [1, "120,128,150", 0]]);
    for (let i = 0; i < 4; i++) { // o chão ondulando para dentro, depois para fora
      const v = (t * 0.55 + i / 4) % 1, r = solta > 0.5 ? 20 + v * 96 : 96 - v * 76; ctx.globalAlpha = Math.sin(v * Math.PI) * 0.7 * f;
      for (let a = 0; a < TAU; a += 4 / r) { if (Math.sin(a * 3 + i * 2.1 + t) < -0.1) continue; const w = Math.sin(a * 7 + i + t * 2) * 3; ctx.fillStyle = Math.sin(a * 5 + i) > 0 ? "#dfe5f2" : cor[1]; ctx.fillRect(Math.round(x + Math.cos(a) * (r + w)), Math.round(y - 3 + Math.sin(a) * (r + w) * 0.36), 3, 2); }
    }
  }
  const l = emana(t, atras ? 16 : 5, atras, (0.3 + 0.5 * f) * (1 - solta * 0.6));
  if (onda > 0) for (let i = 0; i < 44; i++) { // o anel de energia sem forma, cobrindo o chão
    const a = (i / 44) * TAU + sorte(i, 31) * 0.3, s = Math.sin(a), r = R * (0.45 + sorte(i, 32) * 0.6) + Math.sin(t * 3 + i * 2) * 6;
    if (s < 0 === atras) l.push([Math.cos(a) * r, -4 + s * r * 0.36 - Math.abs(Math.sin(t * 2.4 + i * 1.3)) * 9, (7 + sorte(i, 33) * 7) * solta * fim, 0.6]);
  }
  nevoa(ctx, `espalha${atras}`, Math.floor(t * 15), x, y, Math.min(1, f * 1.3) * 0.88, l, [140, 104, 70, 76]);
  for (let i = 0; i < 40; i++) { // grama, areia, neve ou pedrinha: o que tiver no chão
    const a = sorte(i, 34) * TAU + t * (0.3 + sorte(i, 35) * 0.5), s = Math.sin(a), r = (38 + sorte(i, 36) * 52) * (1 - puxa * 0.15) + solta * onda * 14;
    if (s < 0 !== atras) continue;
    const h = puxa * (10 + sorte(i, 37) * 66 + Math.sin(t * 2.6 + i) * 5) * (1 - suave((onda - 0.4) / 1.8)), g = 2 + Math.floor(sorte(i, 38) * 3);
    ctx.globalAlpha = Math.min(1, puxa * 2) * fim; ctx.fillStyle = cor[0]; ctx.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y - 2 + s * r * 0.36 - h) - 1, g + 2, g + 2);
    ctx.fillStyle = cor[2 + (i % 3)]; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 2 + s * r * 0.36 - h), g, g);
  }
  ctx.globalAlpha = 1;
}

function fogo(ctx, x, y, t, f, atras) {
  if (atras) clarao(ctx, x, y, 92, [[0, "255,140,50", 0.34 * f], [0.6, "150,70,214", 0.16 * f], [1, "150,70,214", 0]]);
  chamas(ctx, x, y, t, f, atras);
}
// (ctx, x, y dos pés, segundos da animação, força 0..1, metade de trás?, letra do terreno)
export const ELEMENTOS = { chamas: fogo, trevas, dragao, vento, serpente, rochas, urso, energia, espalha };
