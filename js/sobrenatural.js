// Seres das terras novas (Beta 2.0 Parte 9). Por enquanto é SÓ VISUAL: eles andam, voam
// e soltam chamas pelo mapa, mas não batalham e não mudam nenhuma regra do jogo.
//
// Floresta Espiritual: fantasmas das criaturas do jogo, raposas espirituais (guias ou
//   inimigas), serpentes gigantes, lobos gigantes, golens, dragões espirituais no céu
//   (chamas do azul-claro ao azul-escuro) e fogos-fátuos.
// Terras Demoníacas: demônios verde, amarelo, vermelho, roxo e negro nas Trilhas;
//   laranja-avermelhado e carmesim (evoluções do amarelo e do vermelho) no Desfiladeiro;
//   todos no Reino Infernal, mais os chefes parados no caminho do castelo:
//   Demônio Púrpura, Demônio do Limbo, Rainha Demônio e o Rei Demônio na varanda.
//
// Coordenadas em pixels de arte do mundo (16 por tile), como no ambiente.js.

import { aj, qual } from "./ajustes.js";
import { Seres3D } from "./seres3d.js";
import { Dragoes3D } from "./dragoes3d.js";

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)];
const sortear = (pesos) => { // { nome: peso }
  let r = rnd(Object.values(pesos).reduce((a, b) => a + b, 0));
  for (const [k, p] of Object.entries(pesos)) if ((r -= p) < 0) return k;
  return Object.keys(pesos)[0];
};

function hash(x, y, s) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function ruido(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// ---------- Pintura em grade (material por pixel → cores com luz e contorno) ----------
class Grade {
  constructor(w, h) { this.w = w; this.h = h; this.m = Array.from({ length: h }, () => Array(w).fill(null)); }
  set(x, y, k) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y][x] = k; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.m[y][x] : null; }
  elipse(cx, cy, rx, ry, k, so = null) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 && (!so || so === this.get(x, y))) this.set(x, y, k);
    }
  }
  linha(x0, y0, x1, y1, k, grossura = 1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2 + 1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      for (let g = 0; g < grossura; g++) this.set(x + g * 0.5, y, k);
    }
  }
  // cores: { material: [escuro, médio, claro] } ou cor única; luz vem de cima/esquerda
  pintar(cores, contorno, espelho = false) {
    const c = document.createElement("canvas");
    c.width = this.w; c.height = this.h;
    const ctx = c.getContext("2d");
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const k = this.m[y][x];
      let cor;
      if (k === null) {
        const viz = [this.get(x + 1, y), this.get(x - 1, y), this.get(x, y + 1), this.get(x, y - 1)];
        if (contorno && viz.some((v) => v !== null && !(cores[v]?.semContorno))) cor = contorno;
      } else {
        const p = cores[k];
        if (!p) continue;
        if (typeof p === "string") cor = p;
        else {
          const lista = p.cores || p;
          const cima = this.get(x, y - 1) !== k, baixo = this.get(x, y + 1) !== k, esq = this.get(x - 1, y) !== k;
          cor = cima || esq ? lista[2] : baixo ? lista[0] : lista[1];
          if (lista.length > 3 && hash(x, y, 77) < 0.1) cor = lista[3];
        }
      }
      if (!cor) continue;
      ctx.fillStyle = cor;
      ctx.fillRect(espelho ? this.w - 1 - x : x, y, 1, 1);
    }
    return c;
  }
}

// ---------- Demônios ----------
// cores: corpo [escuro, médio, claro], olho, chamas [claro, médio, escuro]
const DEMONIOS = {
  verde: { nome: "Demônio Verde", corpo: ["#1f5a18", "#3a8a2a", "#6ac04a"], olho: "#f0ff4a", chama: ["#c8ff7a", "#5ad82a", "#1a8a1a"], toxico: true },
  amarelo: { nome: "Demônio Amarelo", corpo: ["#8a6a10", "#c8a020", "#f0d050"], olho: "#ff3a1a", chama: ["#fff6a0", "#ffd83a", "#e8a01a"] },
  vermelho: { nome: "Demônio Vermelho", corpo: ["#6a0e0e", "#b02020", "#e04a3a"], olho: "#ffd83a", chama: ["#ffd65a", "#ff6a1a", "#c8200e"] },
  roxo: { nome: "Demônio Roxo", corpo: ["#3e1460", "#6a2a9a", "#9a5ad0"], olho: "#ff6af0", chama: ["#f0b0ff", "#b04ae8", "#5a1a8a"] },
  negro: { nome: "Demônio Negro", corpo: ["#0a0608", "#1e161c", "#3a2e36"], olho: "#ff2020", chama: ["#5a0a0a", "#1a0608", "#000000"], negro: true },
  laranja: { nome: "Demônio Laranja-Rubro", corpo: ["#8a3a0e", "#d8601a", "#ff8a3a"], olho: "#fff04a", chama: ["#ffe08a", "#ff9a2a", "#d8501a"], evoluido: true },
  carmesim: { nome: "Demônio Carmesim", corpo: ["#4a0410", "#8a0a1e", "#c02a3a"], olho: "#ffffff", chama: ["#ff8aa0", "#e81a3a", "#7a0010"], evoluido: true },
  purpura: { nome: "Demônio Púrpura", corpo: ["#3a0a4a", "#7a1a8a", "#b84ac8"], olho: "#ffe0ff", chama: ["#ffc8ff", "#d040f0", "#6a0a8a"], chefe: true },
  limbo: { nome: "Demônio do Limbo", corpo: ["#14141c", "#2a2a36", "#4a4a5a"], olho: "#8af0ff", chama: ["#e8f0ff", "#7a7a96", "#1a1a26"], chefe: true, negro: true },
  rainha: { nome: "Rainha Demônio", corpo: ["#4a0a24", "#8a1a40", "#c83a64"], olho: "#ffd83a", chama: ["#ffb0e0", "#e02a8a", "#6a0a3a"], chefe: true },
  rei: { nome: "Rei Demônio", corpo: ["#1a0406", "#3a0a0e", "#6a1a1e"], olho: "#ffcf3a", chama: ["#ffd65a", "#e8200e", "#3a0000"], chefe: true },
};

// Desenha um demônio de frente. tam: 1 comum, 2 evoluído, 3 chefe grande.
function criarDemonio(tipo) {
  const d = DEMONIOS[tipo];
  const tam = tipo === "rei" ? 4 : d.chefe ? 3 : d.evoluido ? 2 : 1;
  const W = [0, 20, 24, 30, 34][tam], H = [0, 21, 26, 33, 38][tam];
  const g = new Grade(W, H), cx = W / 2;
  const asas = tam >= 2 && tipo !== "rainha";
  // asas de morcego atrás do corpo
  if (asas) {
    for (const lado of [-1, 1]) {
      const ox = cx + lado * W * 0.18, oy = H * 0.42;
      for (let i = 0; i < 4; i++) {
        const ang = -0.9 + i * 0.45;
        g.linha(ox, oy, ox + lado * Math.cos(ang) * W * 0.42, oy + Math.sin(ang) * H * 0.32, "A");
      }
      for (let y = Math.floor(oy - H * 0.28); y < oy + H * 0.2; y++) for (let x = Math.floor(cx + lado * W * 0.15); lado > 0 ? x < W : x >= 0; x += lado) {
        const dx = Math.abs(x - ox), dy = y - oy;
        if (dx < W * 0.4 && dy > -H * 0.3 + dx * 0.25 && dy < H * 0.12 - dx * 0.12 && !g.get(x, y)) g.set(x, y, "a");
      }
    }
  }
  const trapezio = (y0, y1, m0, m1, k) => { // de cima (meia-largura m0) para baixo (m1)
    for (let y = Math.floor(y0); y < y1; y++) {
      const meia = m0 + ((y - y0) / (y1 - y0)) * (m1 - m0);
      for (let x = Math.floor(cx - meia); x <= cx + meia; x++) g.set(x, y, k);
    }
  };
  if (tipo === "rei") trapezio(H * 0.38, H - 1, W * 0.2, W * 0.4, "R"); // capa
  if (tipo === "rainha") { // cabelo longo caindo pelos lados
    for (const lado of [-1, 1]) for (let y = Math.floor(H * 0.2); y < H * 0.55; y++) {
      g.set(cx + lado * W * 0.2, y, "W"); g.set(cx + lado * (W * 0.2 - 1), y, "W");
    }
  }
  if (tipo === "limbo") { // manto rasgado no lugar das pernas
    for (let y = Math.floor(H * 0.45); y < H; y++) {
      const meia = W * 0.2 + (y - H * 0.45) * 0.35;
      for (let x = Math.floor(cx - meia); x <= cx + meia; x++) if (y < H - 2 || hash(x, y, 5) < 0.5) g.set(x, y, "b");
    }
  }
  // cauda com ponta de lança
  const caudaX = cx + W * 0.28;
  g.linha(cx + 2, H * 0.72, caudaX, H * 0.86, "b");
  g.linha(caudaX, H * 0.86, caudaX + W * 0.12, H * 0.66, "b");
  g.set(caudaX + W * 0.12, H * 0.62, "C"); g.set(caudaX + W * 0.12 - 1, H * 0.64, "C"); g.set(caudaX + W * 0.12 + 1, H * 0.64, "C");
  // pernas
  if (tipo !== "limbo") {
    for (const lado of [-1, 1]) {
      g.linha(cx + lado * W * 0.12, H * 0.72, cx + lado * W * 0.15, H - 2, "b", tam > 1 ? 2 : 1);
      g.set(cx + lado * W * 0.15, H - 1, "C"); g.set(cx + lado * W * 0.15 + lado, H - 1, "C");
    }
  }
  if (tipo === "rainha") trapezio(H * 0.62, H - 1, W * 0.12, W * 0.3, "V"); // vestido
  // tronco
  g.elipse(cx, H * 0.58, W * (d.chefe ? 0.16 : 0.2), H * 0.19, "B");
  // braços com garras
  for (const lado of [-1, 1]) {
    g.linha(cx + lado * W * 0.16, H * 0.46, cx + lado * W * 0.3, H * 0.66, "B", tam > 1 ? 2 : 1);
    g.set(cx + lado * W * 0.31, H * 0.69, "C"); g.set(cx + lado * W * 0.33, H * 0.69, "C");
  }
  // cabeça
  const hy = H * 0.3, hr = W * 0.17;
  g.elipse(cx, hy, hr, hr * 0.95, "B");
  // chifres curvos
  const chifres = tipo === "purpura" ? 2 : 1;
  for (let k = 0; k < chifres; k++) {
    for (const lado of [-1, 1]) {
      let x = cx + lado * hr * (0.55 + k * 0.35), y = hy - hr * (0.7 - k * 0.3);
      const comp = [0, 4, 6, 8, 9][tam] - k * 2;
      for (let i = 0; i < comp; i++) {
        g.set(x, y, "H");
        if (i < comp / 2 && tam > 1) g.set(x + lado * 0.6, y + 0.6, "H");
        x += lado * (i < comp * 0.4 ? 0.9 : 0.3);
        y -= i < comp * 0.4 ? 0.6 : 1;
      }
    }
  }
  if (tipo === "rei" || tipo === "rainha") { // coroa dourada
    for (let x = Math.floor(cx - hr * 0.8); x <= cx + hr * 0.8; x++) {
      g.set(x, hy - hr * 0.9, "G");
      if ((x - Math.floor(cx)) % 2 === 0) g.set(x, hy - hr * 0.9 - 1, "G");
    }
    g.set(cx, hy - hr * 0.9 - 2, "J");
  }
  // olhos e boca
  g.set(cx - hr * 0.45, hy, "E"); g.set(cx + hr * 0.45 - 1, hy, "E");
  if (tam > 1) { g.set(cx - hr * 0.45 + 1, hy, "E"); g.set(cx + hr * 0.45 - 2, hy, "E"); }
  for (let x = Math.floor(cx - hr * 0.4); x < cx + hr * 0.4; x++) g.set(x, hy + hr * 0.5, (x % 2) ? "C" : "K");
  if (tipo === "limbo") for (let i = 0; i < 3; i++) g.linha(cx - W * 0.3, H * 0.5 + i * 3, cx + W * 0.3, H * 0.55 + i * 3, "c"); // correntes

  const [e, m, c] = d.corpo;
  const cores = {
    B: [e, m, c], b: [e, e, m], A: [e, e, m], a: d.negro ? "#05030488" : e + "cc",
    H: tipo === "negro" || tipo === "limbo" ? ["#3a3036", "#5a4e56", "#8a7e86"] : ["#8a7a6a", "#c8b8a0", "#efe4cc"],
    C: "#f4ecd8", K: "#000000", E: d.olho, G: ["#a87a1a", "#ffcf3a", "#fff0a0"], J: "#ff2a4a",
    R: ["#3a0000", "#6a0a0a", "#8a1a1a"], W: ["#1a0410", "#3a0a24", "#5a1a3a"], c: "#8a8a96",
    V: ["#2a0418", "#5a0a30", "#8a1a4a"],
  };
  const contorno = d.negro ? "#3a0808" : "#0a0406";
  const spr = { d: g.pintar(cores, contorno), e: g.pintar(cores, contorno, true), w: W, h: H, tipo, info: d };
  // de onde saem as chamas (pontas dos chifres e ombros)
  spr.chamas = [[cx - hr - 1, hy - hr - 2], [cx + hr, hy - hr - 2], [cx - W * 0.2, H * 0.44], [cx + W * 0.2, H * 0.44]];
  if (tam >= 3) spr.chamas.push([cx, hy - hr - 3]);
  spr.olhos = [[Math.round(cx - hr * 0.45), Math.round(hy)], [Math.round(cx + hr * 0.45 - 1), Math.round(hy)]];
  return spr;
}

// ---------- Seres espirituais ----------
function criarRaposa(hostil) {
  // de lado, virada para a direita; 2 quadros (patas)
  const corpo = hostil ? ["#5a6a9a", "#8a9ad0", "#c0d0f0"] : ["#7ab8e0", "#b8e4ff", "#f0fbff"];
  const quadros = [0, 1].map((q) => {
    const g = new Grade(20, 13);
    g.elipse(9, 7, 5.5, 2.8, "B");          // corpo
    g.elipse(15, 5, 2.8, 2.4, "B");         // cabeça
    g.linha(16, 6, 19, 6.5, "B");           // focinho
    g.set(14, 2, "B"); g.set(14, 1, "B"); g.set(16, 2, "B"); g.set(16, 1, "B"); // orelhas
    for (let k = 0; k < 3; k++) g.elipse(3 - k * 0.5, 5 - k * 1.6, 3, 1.3, "T"); // três caudas soltas
    const p = q ? [[6, 7], [12, 13]] : [[7, 6], [13, 12]];
    for (const [a, b] of p) { g.linha(a, 9, a - (q ? 0 : 1), 12, "b"); g.linha(b, 9, b + (q ? 1 : 0), 12, "b"); }
    g.set(16, 4, "E"); g.set(19, 6, "N");
    return g.pintar({ B: corpo, b: [corpo[0], corpo[0], corpo[1]], T: ["#a8e8ff", "#e0faff", "#ffffff"], E: hostil ? "#ff3a5a" : "#3ac8ff", N: "#1a2a4a" }, hostil ? "#20284a" : "#2a5a8a");
  });
  const espelhos = [0, 1].map((q) => { const c = document.createElement("canvas"); c.width = 20; c.height = 13; const x = c.getContext("2d"); x.scale(-1, 1); x.drawImage(quadros[q], -20, 0); return c; });
  return { d: quadros, e: espelhos, w: 20, h: 13 };
}

function criarLobo() { // lobo gigante espiritual, de lado
  const quadros = [0, 1].map((q) => {
    const g = new Grade(36, 24);
    g.elipse(16, 12, 11, 6, "B");
    g.elipse(9, 10, 6, 6.5, "B");            // peito e ombro (juba)
    g.elipse(28, 7, 5, 4.5, "B");            // cabeça
    g.linha(30, 8, 35, 9, "B", 2);           // focinho
    g.set(26, 2, "B"); g.set(26, 1, "B"); g.set(27, 2, "B"); g.set(29, 2, "B"); g.set(29, 1, "B"); // orelhas
    g.linha(5, 9, 0, 4, "T", 2); g.linha(1, 4, 0, 1, "T");           // cauda erguida
    const passo = q ? 1.5 : -1.5;
    for (const [x, d] of [[8, passo], [12, -passo], [20, passo], [24, -passo]]) g.linha(x, 16, x + d, 23, "b", 2);
    g.set(29, 6, "E"); g.set(35, 9, "N");
    for (let i = 0; i < 10; i++) g.set(6 + i * 2, 6 + (i % 2), "M"); // crista de pelo brilhante
    return g.pintar({ B: ["#6a8ab0", "#a8c8e8", "#e0f0ff"], b: ["#4a6a90", "#6a8ab0", "#a8c8e8"], T: ["#a8d8ff", "#d8f0ff", "#ffffff"], M: "#d8f8ff", E: "#7af0ff", N: "#1a2a3a" }, "#1a3050");
  });
  const espelhos = [0, 1].map((q) => { const c = document.createElement("canvas"); c.width = 36; c.height = 24; const x = c.getContext("2d"); x.scale(-1, 1); x.drawImage(quadros[q], -36, 0); return c; });
  return { d: quadros, e: espelhos, w: 36, h: 24 };
}

const GOLENS = { // espiritual: pedra com musgo e runas azuis; pedra: rocha bruta com olhos de brasa; cristal: translúcido
  espiritual: { B: ["#4a525e", "#7a8494", "#a8b4c4", "#5a6474"], b: ["#3a424e", "#5a6474", "#7a8494"], M: "#4a8a5a", E: "#7af0ff", R: "#4ad8ff", contorno: "#1a1e28" },
  pedra: { B: ["#4a3e34", "#7a6a5a", "#a89480", "#5a4a3e"], b: ["#3a3028", "#5a4a3e", "#7a6a5a"], M: "#6a5a4a", E: "#ffb040", R: "#ff8a2a", contorno: "#1a140e" },
  cristal: { B: ["#2a6a8a", "#5ac0e0", "#c8f6ff", "#3a90b0"], b: ["#1e5070", "#3a90b0", "#5ac0e0"], M: "#d8a8ff", E: "#ffffff", R: "#f0c8ff", contorno: "#0a2a3a" },
  // Parte 13: golem de areia, arenito com grãos escorrendo e olhos cor de âmbar
  areia: { B: ["#8a6434", "#c49a5a", "#ecd08e", "#a87c44"], b: ["#6a4a26", "#8a6434", "#c49a5a"], M: "#f4e2b0", E: "#ffd040", R: "#ffb830", contorno: "#2a1a0a" },
};

function criarGolem(variante = "espiritual") { // golem: tronco, cabeça, braços grandes e runas que brilham
  const g = new Grade(18, 20);
  g.elipse(9, 10, 6.5, 5.5, "B");     // tronco
  g.elipse(9, 4, 3.5, 3, "B");        // cabeça
  for (const lado of [-1, 1]) { g.elipse(9 + lado * 7, 10, 2.2, 4.5, "B"); g.elipse(9 + lado * 7.5, 15, 2, 1.8, "B"); } // braços e punhos
  for (const lado of [-1, 1]) g.elipse(9 + lado * 3, 17, 2.2, 2.6, "b"); // pernas
  for (let i = 0; i < 14; i++) g.set(3 + Math.floor(hash(i, 1, 9) * 12), 5 + Math.floor(hash(i, 2, 9) * 6), "M"); // musgo
  for (const [x, y] of [[7, 4], [11, 4]]) g.set(x, y, "E");
  for (const [x, y] of [[9, 9], [8, 10], [10, 10], [9, 11]]) g.set(x, y, "R");
  const k = GOLENS[variante];
  if (variante === "cristal") for (const [x, y] of [[4, 6], [14, 6], [6, 3], [12, 3], [9, 1]]) g.set(x, y, "M"); // pontas de cristal
  const c = g.pintar(k, k.contorno);
  return { d: c, e: c, w: 18, h: 20, runas: [[9, 9], [8, 10], [10, 10], [9, 11], [7, 4], [11, 4]], brilho: k.R, translucido: variante === "cristal" };
}

function criarDragao(nivel) { // dragão espiritual de lado, 2 quadros de asa
  const corpo = [["#4a8ac8", "#8ac8f0", "#d0f0ff"], ["#3a6ab0", "#6a9ae0", "#b0d8ff"], ["#2a4a9a", "#4a72c8", "#8ab0f0"], ["#1a2a6a", "#2a4aa0", "#5a7ad8"],
    ["#9a6a2a", "#d8a450", "#f6dc98"], ["#8a3a1a", "#c8682a", "#f0a860"]][nivel]; // 4 e 5: dragões do deserto (Parte 13)
  const deserto = nivel >= 4;
  const quadros = [0, 1].map((q) => {
    const g = new Grade(44, 28);
    // asa de trás
    const asa = (cx, cy, cima, k) => {
      for (let i = 0; i < 5; i++) {
        const ang = (cima ? -1.3 : 0.35) + i * 0.28;
        g.linha(cx, cy, cx - 2 + Math.cos(ang) * 16, cy + Math.sin(ang) * (cima ? 14 : 9), k);
      }
      for (let y = 0; y < 28; y++) for (let x = 0; x < 44; x++) {
        const dx = x - cx, dy = y - cy;
        const dentro = cima ? dy < 0 && dy > -13 + Math.abs(dx) * 0.4 && Math.abs(dx) < 15 : dy > 0 && dy < 9 - Math.abs(dx) * 0.4 && Math.abs(dx) < 15;
        if (dentro && !g.get(x, y)) g.set(x, y, "a");
      }
    };
    asa(20, 12, q === 0, "A");
    g.elipse(20, 14, 9, 3.5, "B");               // corpo
    for (let i = 0; i < 12; i++) g.set(11 - i, 14 + Math.sin(i / 2.5) * 2, "B"); // cauda
    g.set(0, 13, "T"); g.set(0, 15, "T"); g.set(1, 14, "T");
    g.linha(27, 13, 34, 9, "B", 2);               // pescoço
    g.elipse(36, 8.5, 3.5, 2.5, "B");             // cabeça
    g.linha(38, 9, 42, 10, "B");                  // focinho
    g.linha(35, 6, 32, 3, "H"); g.linha(37, 6, 35, 2, "H"); // chifres
    g.set(37, 8, "E");
    for (let i = 0; i < 6; i++) g.set(14 + i * 2, 10.5, "M"); // crista
    for (const x of [16, 23]) g.linha(x, 17, x + 1, 20, "b");  // patas
    if (deserto) return g.pintar({ B: corpo, b: [corpo[0], corpo[0], corpo[1]], A: [corpo[0], corpo[0], corpo[1]], a: corpo[1] + "dd", H: "#3a2a1a", T: corpo[2], M: "#6a3a1a", E: "#ff3a1a" }, "#2a1608");
    return g.pintar({ B: corpo, b: [corpo[0], corpo[0], corpo[1]], A: [corpo[0], corpo[0], corpo[1]], a: corpo[1] + "aa", H: "#e8f8ff", T: corpo[2], M: "#e8ffff", E: "#ffffff" }, "#0a1430");
  });
  const espelhos = [0, 1].map((q) => { const c = document.createElement("canvas"); c.width = 44; c.height = 28; const x = c.getContext("2d"); x.scale(-1, 1); x.drawImage(quadros[q], -44, 0); return c; });
  return { d: quadros, e: espelhos, w: 44, h: 28 };
}

// chamas espirituais, do azul-claro (mais fraca) ao azul-escuro (mais forte, queima matéria)
const CHAMA_ESPIRITUAL = [
  ["#ffffff", "#c8f4ff", "#7ad8ff"],
  ["#e0f8ff", "#7ac8ff", "#3a8ae8"],
  ["#a8d8ff", "#3a7ae8", "#1a3ab0"],
  ["#7aa8ff", "#1a3ac8", "#0a0a6a"],
];

// Fantasma: a mesma criatura do jogo, translúcida e azulada, flutuando
function criarFantasma(spr) {
  const fazer = (img) => {
    const c = document.createElement("canvas");
    c.width = spr.w; c.height = spr.h + 3;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, spr.w, spr.h);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(170,225,255,.72)";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = "source-over";
    // rabinho de fantasma no lugar dos pés
    const d = ctx.getImageData(0, 0, c.width, c.height);
    for (let x = 0; x < c.width; x++) {
      let fundo = -1;
      for (let y = c.height - 1; y >= 0; y--) if (d.data[(y * c.width + x) * 4 + 3] > 0) { fundo = y; break; }
      if (fundo < 0) continue;
      const extra = 1 + ((x + 1) % 3 === 0 ? 2 : (x % 3 === 0 ? 1 : 0));
      ctx.fillStyle = "rgba(170,225,255,.55)";
      ctx.fillRect(x, fundo + 1, 1, extra);
    }
    return c;
  };
  return { d: fazer(spr.d), e: fazer(spr.e), w: spr.w, h: spr.h + 3 };
}

// ---------- Tipos de ser ----------
const ZONA_SERES = {
  espiritual: { fantasma: 30, raposa: 22, raposaHostil: 8, serpente: 9, lobo: 7, golem: 10 },
  trilhas: { verde: 30, amarelo: 25, vermelho: 22, roxo: 15, negro: 5 },
  desfiladeiro: { laranja: 32, carmesim: 26, amarelo: 14, vermelho: 14, roxo: 8 },
  reino: { vermelho: 14, roxo: 20, negro: 20, carmesim: 20, laranja: 12, verde: 4 },
  pedra: { golemPedra: 55, golemCristal: 45 },
  deserto: { golemAreia: 100 },
  dunas: { golemAreia: 100 },
};
const MAX_ZONA = { espiritual: 7, trilhas: 7, desfiladeiro: 7, reino: 9, pedra: 4, deserto: 1, dunas: 2 };
const VEL = { fantasma: 7, raposa: 22, raposaHostil: 18, serpente: 9, lobo: 12, golem: 3, golemPedra: 3, golemCristal: 4, golemAreia: 3 };
const SOPRO_AREIA = ["#fff0c0", "#e8c070", "#b07a30"]; // o dragão do deserto sopra areia quente
// Parte 15: dragões serpente novos. nivel: 6 gelo (Picos Gelados), 7 jade (Selva), 8 trovão (Planalto), 9 infernal
const SOPRO_NOVO = { 6: ["#ffffff", "#c8f0ff", "#7ac8ff"], 7: ["#e0fff0", "#7ae8c8", "#2a9a8a"], 8: ["#ffffd0", "#fff040", "#a08aff"], 9: ["#ffe08a", "#ff6a1a", "#8a0a0a"] };
const soproDe = (n) => SOPRO_NOVO[n] || (n >= 4 ? SOPRO_AREIA : CHAMA_ESPIRITUAL[n]);
const CORES_PAPAGAIO = [["#e8202a", "#ffd83a", "#2a6ae8"], ["#2a8ae8", "#ffd83a", "#1a3a8a"], ["#3ac83a", "#ff3a2a", "#ffd83a"], ["#ffcf1a", "#2ab8e8", "#e86a1a"]];

export class Sobrenatural {
  constructor(amb) {
    this.a = amb;
    this.m = amb.m;
    this.dm = this.m.m.demoniaco || null;
    this.esp = this.m.m.espiritual || null;
    this.seres = [];
    this.particulas = [];
    this.dragoes = [];
    this.relogio = 0;
    this.relogioDragao = rnd(6, 14);
    this.spr = { demonios: {}, raposa: criarRaposa(false), raposaHostil: criarRaposa(true), lobo: criarLobo(), golem: criarGolem(),
      golemPedra: criarGolem("pedra"), golemCristal: criarGolem("cristal"), golemAreia: criarGolem("areia"), fantasmas: new Map() };
    this.hb = this.m.m.habitats || null;
    this.saltadores = [];
    this.aves = [];
    this.raios = [];
    this.relogioRaio = rnd(2, 5);
    this.relogioAves = rnd(3, 8);
    for (const t of Object.keys(DEMONIOS)) { this.spr.demonios[t] = criarDemonio(t); this.spr.demonios[t].tipo = t; }
    this.d3d = new Dragoes3D(); // Beta 4.0 Parte 14: dragões com DNA novo
    this.s3d = new Seres3D(); // Beta 4.0 Parte 13: os seres redesenhados (montados aos poucos)
    this.spr.dragoes = [0, 1, 2, 3, 4, 5].map(criarDragao);
    this.relogioDragaoAreia = rnd(20, 45);
    this.chefes = (this.m.m.chefes || []).map((c) => ({ ...c, x: c.x * 16 + 8, y: c.y * 16 + 15, fase: rnd(10), ty: c.y }));
    const k = this.m.m.castelo;
    if (k) { // o Rei fica na varanda do castelo
      const cast = this.m.sprites.castelo, X = k.x * 16 + Math.floor((k.w * 16 - cast.width) / 2), Y = (k.y + k.h) * 16 - cast.height;
      this.chefes.push({ tipo: "rei", x: X + cast.varanda.x, y: Y + cast.varanda.y, fase: 0, ty: k.y + k.h - 1, varanda: true });
    }
  }

  zonaEm(px, py) {
    const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    if (!this.m.dentro(tx, ty)) return null;
    const c = this.m.tile(tx, ty);
    if (c === "E" || (c === "." && this.esp && tx < this.esp.x1)) return "espiritual";
    const hb = this.hb;
    if (hb && (!this.esp || tx >= this.esp.x1) && tx < hb.xe) { // habitats da Parte 10
      if (c === "d") return "dunas";
      if (c === "O" || ("~wY.".includes(c) && ty < hb.oy && tx < hb.agua_x1)) return "selva";
      if (c === "I" || c === "i" || (c === "." && (ty < hb.oy || (tx >= hb.xb && ty <= hb.planalto_y1)))) return "planalto";
      if ("Pcov".includes(c) || (c === "." && tx >= hb.xb && ty <= hb.pedra_y1)) return "pedra";
      if ("Kk".includes(c) || (",=M".includes(c) && tx >= hb.xb)) return "fogo";
      // Parte 13: areia (o Deserto Dourado e o Grande Deserto a leste dele)
      if (c === "D" || (hb.xd && tx >= hb.xd && tx < hb.xb && ty >= hb.oy && ".v~T^".includes(c))) return "deserto";
    }
    if (!this.dm || tx < this.dm.x0) return null;
    if (c === "J") return "desfiladeiro";
    if (c === "Q" || c === ",") return ty <= this.dm.reino_y1 ? "reino" : "trilhas";
    return null;
  }

  pode(ser, px, py) { // o ser só anda no chão da própria zona, longe de obstáculos
    return [[0, 0], [-4, 0], [4, 0], [0, -3]].every(([dx, dy]) => {
      const z = this.zonaEm(px + dx, py + dy);
      return z && (z === ser.zona || (ser.zona !== "espiritual" && z !== "espiritual" && z !== "deserto" && ser.zona !== "deserto"));
    });
  }

  // ---------- Atualização ----------
  atualizar(dt, t) {
    const a = this.a, v = a.vista;
    if (!v) return;
    this.relogio -= dt;
    if (this.relogio <= 0) { this.relogio = 0.4; this.nascer(); }
    this.seres = this.seres.filter((s) => this.mover(s, dt, t));
    for (const c of this.chefes) {
      c.fase += dt;
      if (this.longe(c.x, c.y, 40)) continue;
      this.soltarChamas(this.spr.demonios[c.tipo], c.x, c.y, dt, 2.5, c.tipo === "rei" ? 1.4 : 1);
    }
    this.vigiarDragoes(dt, t);
    this.fogosFatuos(dt, t);
    this.habitats(dt, t);
    this.particulas = this.particulas.filter((q) => {
      q.vida += dt;
      q.x += (q.vx || 0) * dt; q.y += (q.vy || 0) * dt;
      if (q.k === "fatuo") { q.x += Math.sin(t * 1.3 + q.s * 7) * 6 * dt; q.y += Math.cos(t * 0.9 + q.s * 5) * 3 * dt; }
      return q.vida < q.max;
    });
  }

  longe(x, y, folga) {
    const v = this.a.vista;
    return x < v.x0 - folga || x > v.x1 + folga || y < v.y0 - folga || y > v.y1 + folga;
  }

  nascer() {
    const a = this.a, v = a.vista;
    const z = this.zonaEm(a.jx, a.jy) || this.zonaEm(v.x0 + (v.x1 - v.x0) / 2, v.y0 + (v.y1 - v.y0) / 2);
    if (!z || !ZONA_SERES[z]) return;
    if (this.seres.filter((s) => s.zona === z).length >= MAX_ZONA[z]) return;
    const nome = sortear(ZONA_SERES[z]);
    for (let tentativa = 0; tentativa < 12; tentativa++) {
      const x = rnd(v.x0 + 24, v.x1 - 24), y = rnd(v.y0 + 24, v.y1 - 24);
      if (Math.hypot(x - a.jx, y - a.jy) < 56) continue;
      const ser = { nome, zona: z, x, y, dir: Math.random() < 0.5 ? 1 : -1, estado: "parado", timer: rnd(0.5, 3), fase: rnd(10), a: 0, vida: 0 };
      if (!this.pode(ser, x, y)) continue;
      if (DEMONIOS[nome]) { ser.demonio = true; ser.spr = this.spr.demonios[nome]; ser.vel = DEMONIOS[nome].evoluido ? 15 : 12; }
      else if (nome === "fantasma") {
        const esp = escolher(Object.keys(a.criaturas));
        if (!this.spr.fantasmas.has(esp)) this.spr.fantasmas.set(esp, criarFantasma(a.spriteCriatura(esp)));
        ser.spr = this.spr.fantasmas.get(esp); ser.vel = VEL.fantasma; ser.esp = esp;
      } else if (nome === "serpente") {
        ser.vel = VEL.serpente; ser.corpo = Array.from({ length: 26 }, () => ({ x, y })); ser.ang = rnd(6.28);
      } else ser.vel = VEL[nome];
      this.seres.push(ser);
      return;
    }
  }

  mover(s, dt, t) {
    const a = this.a;
    s.vida += dt; s.fase += dt;
    const some = this.longe(s.x, s.y, 120);
    s.a = some ? s.a - dt * 2 : Math.min(1, s.a + dt * 1.5);
    if (some && s.a <= 0) return false;
    const distJ = Math.hypot(s.x - a.jx, s.y - a.jy);

    if (s.nome === "serpente") return this.moverSerpente(s, dt, t);
    if (s.nome === "raposa" && distJ < 50 && s.estado !== "guiando") { // guia: se afasta um pouco e olha para trás
      s.estado = "guiando"; s.timer = rnd(1.2, 2);
      const ang = Math.atan2(s.y - a.jy, s.x - a.jx) + rnd(-0.5, 0.5);
      s.ax = s.x + Math.cos(ang) * 40; s.ay = s.y + Math.sin(ang) * 30;
    }
    if (s.nome === "raposaHostil" && distJ < 70) { s.dir = a.jx > s.x ? 1 : -1; if (s.estado === "andando") s.estado = "parado"; s.timer = Math.max(s.timer, 0.5); }

    s.timer -= dt;
    if (s.estado === "parado" && s.timer <= 0) {
      s.estado = "andando"; s.timer = rnd(1.5, 4);
      const ang = rnd(Math.PI * 2), d = rnd(20, 60);
      s.ax = s.x + Math.cos(ang) * d; s.ay = s.y + Math.sin(ang) * d * 0.7;
    } else if ((s.estado === "andando" || s.estado === "guiando") && s.timer <= 0) {
      s.estado = s.estado === "guiando" ? "olhando" : "parado"; s.timer = rnd(1, 3.5);
      if (s.estado === "olhando") s.dir = a.jx > s.x ? 1 : -1;
      if (s.nome === "lobo" && Math.random() < 0.3) { s.estado = "uivando"; s.timer = 2.4; a.somDe("uivo", s.x, s.y, 1.2); }
      if (s.demonio && Math.random() < 0.15) a.somDe("rosnado", s.x, s.y, 0.8);
    } else if ((s.estado === "olhando" || s.estado === "uivando") && s.timer <= 0) { s.estado = "parado"; s.timer = rnd(0.5, 2); }

    if (s.estado === "andando" || s.estado === "guiando") {
      const dx = s.ax - s.x, dy = s.ay - s.y, d = Math.hypot(dx, dy);
      if (d < 2) { s.estado = s.estado === "guiando" ? "olhando" : "parado"; s.timer = rnd(0.8, 2.5); if (s.estado === "olhando") s.dir = a.jx > s.x ? 1 : -1; }
      else {
        const vel = s.vel * (s.estado === "guiando" ? 1.6 : 1);
        const nx = s.x + (dx / d) * vel * dt, ny = s.y + (dy / d) * vel * dt;
        if (this.pode(s, nx, ny)) { s.x = nx; s.y = ny; if (Math.abs(dx) > 0.5) s.dir = dx > 0 ? 1 : -1; }
        else { s.estado = "parado"; s.timer = rnd(0.3, 1.2); }
      }
    }
    if (s.demonio && s.a > 0.3) this.soltarChamas(s.spr, s.x, s.y, dt, 1, 1);
    return true;
  }

  moverSerpente(s, dt, t) {
    s.ang += Math.sin(t * 0.7 + s.fase) * dt * 0.9;
    const passo = s.vel * dt;
    const nx = s.x + Math.cos(s.ang) * passo, ny = s.y + Math.sin(s.ang) * passo * 0.7;
    if (this.pode(s, nx, ny)) { s.x = nx; s.y = ny; } else s.ang += Math.PI * rnd(0.5, 1);
    // o corpo segue a cabeça, com uma ondulação de lado
    s.corpo.unshift({ x: s.x, y: s.y });
    s.corpo.length = 26;
    return true;
  }

  // ---------- Habitats da Parte 10 ----------
  habitats(dt, t) {
    const a = this.a, v = a.vista, z = this.zonaEm(a.jx, a.jy);
    const m = this.m;
    // Selva das Cachoeiras: criaturas de água saltando no lago fundo, e papagaios cruzando o céu
    if (z === "selva" && this.saltadores.length < 3 && Math.random() < dt * 0.8) {
      for (let k = 0; k < 10; k++) {
        const x = rnd(v.x0, v.x1), y = rnd(v.y0, v.y1);
        if (m.tile(Math.floor(x / 16), Math.floor(y / 16)) !== "w") continue;
        const esp = escolher(["gotalim", "gotalim", "marolha", "abissauro"].filter((e) => a.criaturas[e]));
        if (!esp) break;
        this.saltadores.push({ x, y, esp, spr: a.spriteCriatura(esp), estado: "fundo", timer: rnd(0.5, 2.5), dir: Math.random() < 0.5 ? 1 : -1, p: 0 });
        break;
      }
    }
    this.saltadores = this.saltadores.filter((b) => {
      b.timer -= dt;
      if (b.estado === "fundo" && b.timer <= 0) { b.estado = "saltando"; b.p = 0; a.respingo(b.x, b.y); a.somDe("splash", b.x, b.y, 0.7); }
      if (b.estado === "saltando") {
        b.p += dt / 1.1;
        if (b.p >= 1) { b.estado = "fundo"; b.timer = rnd(2, 5); b.x += b.dir * 22; a.respingo(b.x, b.y); b.dir = Math.random() < 0.5 ? 1 : -1; }
      }
      return !this.longe(b.x, b.y, 60) && m.tile(Math.floor(b.x / 16), Math.floor(b.y / 16)) !== undefined;
    });
    this.relogioAves -= dt;
    if (z === "selva" && this.relogioAves <= 0) {
      this.relogioAves = rnd(6, 14);
      const lado = Math.random() < 0.5 ? 1 : -1, n = 3 + Math.floor(rnd(4)), y = rnd(v.y0 + 40, v.y1 - 40), vy = rnd(-10, 10);
      for (let i = 0; i < n; i++) {
        this.aves.push({ x: (lado > 0 ? v.x0 - 10 : v.x1 + 10) - lado * i * rnd(8, 14), y: y + rnd(-14, 14), vx: lado * rnd(46, 56), vy, alt: rnd(36, 50), fase: rnd(10), cor: escolher(CORES_PAPAGAIO), dir: lado });
      }
      a.somDe("papagaio", a.jx - lado * 80, a.jy, 1);
    }
    this.aves = this.aves.filter((b) => { b.x += b.vx * dt; b.y += b.vy * dt; b.fase += dt; return !this.longe(b.x, b.y - b.alt, 80); });
    // Planalto das Tempestades: raios caindo (de preferência nas pedras para-raios) e faíscas nos pés
    this.relogioRaio -= dt;
    if (z === "planalto" && this.relogioRaio <= 0 && aj.tempestade) {
      this.relogioRaio = rnd(2.5, 7);
      let alvo = null;
      if (Math.random() < 0.65) {
        const lista = [];
        for (let ty = Math.floor(v.y0 / 16); ty <= v.y1 / 16; ty++) for (let tx = Math.floor(v.x0 / 16); tx <= v.x1 / 16; tx++) if (m.tile(tx, ty) === "i") lista.push({ x: tx * 16 + 8, y: ty * 16 - 12 });
        alvo = lista.length ? escolher(lista) : null;
      }
      alvo ??= { x: rnd(v.x0 + 30, v.x1 - 30), y: rnd(v.y0 + 40, v.y1 - 20) };
      const pontos = [], galhos = [];
      let x = alvo.x + rnd(-40, 40), y = v.y0 - 10;
      const passos = 9;
      for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        pontos.push({ x: x + (alvo.x - x) * f + (i && i < passos ? rnd(-10, 10) : 0), y: y + (alvo.y - y) * f });
        if (i > 2 && i < passos - 1 && Math.random() < 0.35) galhos.push({ i, dx: rnd(-26, 26), dy: rnd(12, 24) });
      }
      this.raios.push({ pontos, galhos, t: 0, alvo });
      const dist = Math.hypot(alvo.x - a.jx, alvo.y - a.jy) / 16;
      setTimeout(() => a.som?.tocar("trovao", Math.max(0.35, 1 - dist / 30), (alvo.x - a.jx) / 200), Math.min(1500, dist * 60));
      for (let i = 0; i < 10; i++) this.particulas.push({ k: "faisca", x: alvo.x, y: alvo.y + 12, vx: rnd(-40, 40), vy: rnd(-50, -10), vida: 0, max: rnd(0.3, 0.6) });
    }
    this.raios = this.raios.filter((r) => (r.t += dt) < 0.45);
    const andando = Math.abs(m.vis.x - m.pos.x) + Math.abs(m.vis.y - m.pos.y) > 0.05;
    if (z === "planalto" && andando && Math.random() < dt * 9) {
      this.particulas.push({ k: "faisca", x: a.jx + rnd(-4, 4), y: a.jy + 1, vx: rnd(-18, 18), vy: rnd(-26, -8), vida: 0, max: rnd(0.2, 0.4) });
    }
    // Campos de Chamas: brasas subindo pelo ar
    if (z === "fogo" && Math.random() < dt * 14) {
      this.particulas.push({ k: "brasa", x: rnd(v.x0, v.x1), y: rnd(v.y0 + 40, v.y1 + 20), vx: rnd(-6, 6), vy: rnd(-30, -16), vida: 0, max: rnd(1.5, 3) });
    }
  }

  desenharSaltador(b, t) { // ondinha onde ela está, ou o salto em arco
    const ctx = this.m.ctx;
    if (b.estado === "fundo") {
      const r = 3 + ((t * 3) % 4);
      ctx.fillStyle = "rgba(200,225,255,.45)";
      this.m.px(Math.round(b.x - r), Math.round(b.y), Math.round(r * 2), 1);
      return;
    }
    const alt = Math.sin(b.p * Math.PI) * 24, x = b.x + b.dir * 22 * b.p;
    const spr = b.spr, img = b.dir > 0 ? spr.d : spr.e;
    ctx.save();
    const cx = Math.round(x) * 3, cy = Math.round(b.y - alt) * 3;
    ctx.translate(cx, cy);
    ctx.rotate((b.p - 0.5) * 1.6 * b.dir); // gira no ar, de cabeça pra cima e depois pra baixo
    ctx.drawImage(img, -spr.w * 1.5, -spr.h * 1.5, spr.w * 3, spr.h * 3);
    ctx.restore();
  }

  desenharAve(b) { // papagaios: corpo, asa batendo e cauda colorida
    const ctx = this.m.ctx;
    const asa = Math.floor(b.fase * 10) % 2;
    const x = Math.round(b.x), y = Math.round(b.y - b.alt);
    ctx.fillStyle = "rgba(0,0,0,.15)"; this.m.px(x - 3, Math.round(b.y), 6, 1);
    ctx.fillStyle = b.cor[0]; this.m.px(x - 2, y, 5, 2);
    ctx.fillStyle = b.cor[1]; this.m.px(x - 1, y + (asa ? -2 : 2), 3, asa ? 2 : 1);
    ctx.fillStyle = b.cor[2]; this.m.px(x - 2 - b.dir * 2, y + 1, 2, 1); this.m.px(x - 3 - b.dir * 3, y + 2, 2, 1);
    ctx.fillStyle = "#ffd83a"; this.m.px(x + b.dir * 3, y, 1, 1);
  }

  desenharHabitats(t) {
    const ctx = this.m.ctx, a = this.a;
    for (const b of this.saltadores) this.desenharSaltador(b, t);
    for (const b of this.aves) this.desenharAve(b);
    if (this.raios.length) {
      const c = this.m.cam;
      for (const r of this.raios) {
        const k = r.t < 0.08 ? 1 : r.t < 0.16 ? 0.3 : r.t < 0.24 ? 0.8 : Math.max(0, 1 - r.t * 2.2); // pisca duas vezes
        ctx.fillStyle = `rgba(220,235,255,${(k * 0.35).toFixed(2)})`; // clarão na tela
        ctx.fillRect(c.x * 3, c.y * 3, c.w * 3, c.h * 3);
        for (const [larg, cor] of [[9, `rgba(140,190,255,${(k * 0.4).toFixed(2)})`], [3, `rgba(255,255,255,${k.toFixed(2)})`]]) {
          ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineJoin = "miter";
          ctx.beginPath();
          r.pontos.forEach((p, i) => (i ? ctx.lineTo(p.x * 3, p.y * 3) : ctx.moveTo(p.x * 3, p.y * 3)));
          for (const g of r.galhos) { const p = r.pontos[g.i]; ctx.moveTo(p.x * 3, p.y * 3); ctx.lineTo((p.x + g.dx) * 3, (p.y + g.dy) * 3); }
          ctx.stroke();
        }
      }
    }
    if (a.pesos.tempestade > 0.15 && aj.tempestade) { // chuva fina e inclinada
      const c = this.m.cam;
      ctx.strokeStyle = `rgba(180,200,230,${(0.35 * Math.min(1, a.pesos.tempestade * 1.5)).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 90 * qual().part; i++) {
        const sx = (hash(i, 1, 400) * c.w + t * 60 + hash(i, 2, 400) * 40) % c.w, sy = (hash(i, 3, 400) * c.h + t * 260 * (0.8 + hash(i, 4, 400) * 0.4)) % c.h;
        const X = (c.x + sx) * 3, Y = (c.y + sy) * 3;
        ctx.moveTo(X, Y); ctx.lineTo(X - 6, Y + 18);
      }
      ctx.stroke();
    }
  }

  soltarChamas(spr, x, y, dt, taxa, escala) {
    const cor = spr.info.chama;
    for (const [cx, cy] of spr.chamas) {
      if (Math.random() > taxa * dt * 6) continue;
      this.particulas.push({
        k: "chama", x: x - spr.w / 2 + cx + rnd(-1, 1), y: y - spr.h + cy, vx: rnd(-3, 3), vy: rnd(-16, -9) * escala,
        vida: 0, max: rnd(0.35, 0.7) * escala, cor, negro: !!spr.info.negro, toxico: !!spr.info.toxico,
      });
    }
  }

  vigiarDragoes(dt, t) {
    const a = this.a, v = a.vista;
    this.relogioDragao -= dt;
    if (this.relogioDragao <= 0 && this.zonaEm(a.jx, a.jy) === "espiritual" && this.dragoes.length < 1) {
      this.relogioDragao = rnd(14, 30);
      const lado = Math.random() < 0.5 ? 1 : -1, nivel = Math.floor(rnd(4));
      this.dragoes.push({ x: lado > 0 ? v.x0 - 40 : v.x1 + 40, y: rnd(v.y0 + 40, v.y1 - 60), dir: lado, vx: lado * rnd(34, 46), alt: rnd(50, 70), fase: 0, nivel, sopro: rnd(1.5, 4) });
      a.somDe("rugido", a.jx + lado * -100, a.jy, 0.9);
    }
    // Parte 13: dragões do deserto cruzando o céu do Deserto Dourado e do Mar de Dunas (raros)
    this.relogioDragaoAreia -= dt;
    const zd = this.zonaEm(a.jx, a.jy);
    if (this.relogioDragaoAreia <= 0 && (zd === "deserto" || zd === "dunas") && this.dragoes.length < 1) {
      this.relogioDragaoAreia = rnd(40, 90);
      const lado = Math.random() < 0.5 ? 1 : -1;
      this.dragoes.push({ x: lado > 0 ? v.x0 - 40 : v.x1 + 40, y: rnd(v.y0 + 50, v.y1 - 40), dir: lado, vx: lado * rnd(40, 52), alt: rnd(56, 76), fase: 0,
        nivel: Math.random() < 0.7 ? 4 : 5, sopro: rnd(2, 4) });
      a.somDe("rugido", a.jx + lado * -100, a.jy, 0.8);
    }
    // Parte 15: dragões serpente novos nos outros biomas (raros, um de cada vez)
    this.relogioDragaoNovo = (this.relogioDragaoNovo ?? rnd(15, 35)) - dt;
    if (this.relogioDragaoNovo <= 0 && this.dragoes.length < 1) {
      const tx = Math.floor(a.jx / 16), ty = Math.floor(a.jy / 16), c = this.m.dentro(tx, ty) ? this.m.tile(tx, ty) : null;
      const nivel = c === "N" ? 6 : zd === "selva" ? 7 : zd === "planalto" ? 8 : ["fogo", "trilhas", "desfiladeiro", "reino"].includes(zd) ? 9 : 0;
      this.relogioDragaoNovo = rnd(35, 75);
      if (nivel) {
        const lado = Math.random() < 0.5 ? 1 : -1;
        this.dragoes.push({ x: lado > 0 ? v.x0 - 40 : v.x1 + 40, y: rnd(v.y0 + 40, v.y1 - 50), dir: lado, vx: lado * rnd(34, 46), alt: rnd(52, 72), fase: 0, nivel, sopro: rnd(1.5, 4) });
        a.somDe("rugido", a.jx + lado * -100, a.jy, 0.85);
      }
    }
    for (const d of this.dragoes) this.d3d.modelo(d.nivel, 0); // já vai montando o dragão novo enquanto ele chega
    this.dragoes = this.dragoes.filter((d) => {
      d.fase += dt; d.x += d.vx * dt; d.y += Math.sin(d.fase * 0.8) * 6 * dt;
      d.sopro -= dt;
      if (d.sopro < 0 && d.sopro > -0.9) { // sopro de chama espiritual
        const boca = { x: d.x + d.dir * 20, y: d.y - d.alt - 3 };
        for (let i = 0; i < 3; i++) {
          this.particulas.push({ k: "sopro", x: boca.x, y: boca.y, vx: d.dir * rnd(50, 80), vy: rnd(10, 30), vida: 0, max: rnd(0.4, 0.7), cor: soproDe(d.nivel) });
        }
      } else if (d.sopro <= -0.9) d.sopro = rnd(2.5, 5);
      return !(d.fase > 2 && this.longe(d.x, d.y - d.alt, 80));
    });
  }

  fogosFatuos(dt, t) {
    const a = this.a, v = a.vista;
    if (this.zonaEm(a.jx, a.jy) !== "espiritual") return;
    if (this.particulas.filter((q) => q.k === "fatuo").length > 14 || Math.random() > dt * 4) return;
    const x = rnd(v.x0, v.x1), y = rnd(v.y0, v.y1);
    if (this.zonaEm(x, y) !== "espiritual") return;
    this.particulas.push({ k: "fatuo", x, y, vida: 0, max: rnd(4, 8), s: Math.random(), cor: CHAMA_ESPIRITUAL[Math.floor(rnd(4))] });
  }

  // ---------- Desenho ----------
  desenharLinha(linha, t) {
    const ctx = this.m.ctx;
    for (const s of this.seres) {
      if (Math.floor((s.y - 1) / 16) !== linha) continue;
      this.desenharSer(s, t);
    }
    for (const c of this.chefes) {
      if (c.ty !== linha) continue;
      const spr = this.spr.demonios[c.tipo];
      this.desenharDemonio(spr, c.x, c.y, 1, c.fase, false, !c.varanda);
    }
  }

  // Parte 13: pose do ser redesenhado (p parado, a0..a3 andando, u uivando)
  pose3d(s) {
    if (s.estado === "uivando") return "u";
    if (s.estado !== "andando" && s.estado !== "guiando") return "p";
    const v = s.demonio ? 1.3 : s.nome?.startsWith("golem") ? 0.7 : s.nome === "lobo" ? 1.4 : 2.6;
    return "a" + (Math.floor(((s.fase * v) % 1) * 4) % 4);
  }
  desenharSer(s, t) {
    const ctx = this.m.ctx;
    ctx.globalAlpha = Math.max(0, s.a);
    if (s.nome === "serpente") this.desenharSerpente(s, t);
    else if (s.demonio) this.desenharDemonio(s.spr, s.x, s.y, s.dir, s.fase, s.estado === "andando", true, this.pose3d(s));
    else if (s.nome === "fantasma") {
      const dy = Math.round(Math.sin(s.fase * 2) * 2) - 3;
      ctx.globalAlpha = s.a * (0.55 + 0.15 * Math.sin(s.fase * 3));
      this.a.blit(s.dir > 0 ? s.spr.d : s.spr.e, s.x - s.spr.w / 2, s.y - s.spr.h + dy, s.spr.w, s.spr.h);
    } else if (s.nome.startsWith("golem") && this.s3d.topo(s.nome, this.pose3d(s), this.spr[s.nome])) { // Parte 13: golem novo
      const spr = this.s3d.topo(s.nome, this.pose3d(s), this.spr[s.nome]);
      this.a.sombraChao(s.x, s.y, 7);
      if (s.nome === "golemCristal") ctx.globalAlpha = Math.max(0, s.a) * 0.9;
      this.a.blit(s.dir > 0 ? spr.d : spr.e, s.x - spr.w / 2, s.y - spr.h + 1, spr.w, spr.h);
    } else if (s.nome.startsWith("golem")) {
      const spr = this.spr[s.nome];
      this.a.sombraChao(s.x, s.y, 7);
      if (spr.translucido) ctx.globalAlpha = Math.max(0, s.a) * 0.82;
      const dy = s.estado === "andando" ? -Math.round(Math.abs(Math.sin(s.fase * 3))) : 0;
      this.a.blit(spr.d, s.x - spr.w / 2, s.y - spr.h + 1 + dy, spr.w, spr.h);
      ctx.globalAlpha = Math.max(0, s.a) * (0.4 + 0.5 * Math.sin(t * 2 + s.fase));
      ctx.fillStyle = spr.brilho;
      for (const [rx, ry] of spr.runas) this.m.px(Math.round(s.x - spr.w / 2) + rx, Math.round(s.y - spr.h + 1 + dy) + ry);
    } else if (this.s3d.topo(s.nome, this.pose3d(s), this.spr[s.nome])) { // Parte 13: raposa e lobo novos
      const spr = this.s3d.topo(s.nome, this.pose3d(s), this.spr[s.nome]);
      this.a.sombraChao(s.x, s.y, Math.ceil(spr.w * 0.3));
      ctx.globalAlpha = Math.max(0, s.a) * 0.95;
      ctx.shadowColor = s.nome === "raposaHostil" ? "#ff5a7a" : "#9ae8ff"; ctx.shadowBlur = 8; // brilho espiritual
      this.a.blit(s.dir > 0 ? spr.d : spr.e, s.x - spr.w / 2, s.y - spr.h + 1, spr.w, spr.h);
      ctx.shadowBlur = 0;
    } else {
      const spr = this.spr[s.nome], movendo = s.estado === "andando" || s.estado === "guiando";
      const q = movendo ? Math.floor(s.fase * (s.nome === "lobo" ? 5 : 9)) % 2 : 0;
      this.a.sombraChao(s.x, s.y, Math.ceil(spr.w * 0.35));
      ctx.globalAlpha = Math.max(0, s.a) * 0.92;
      const dy = s.estado === "uivando" ? -1 : 0;
      this.a.blit(s.dir > 0 ? spr.d[q] : spr.e[q], s.x - spr.w / 2, s.y - spr.h + 1 + dy, spr.w, spr.h);
      // brilho em volta dos seres espirituais
      ctx.globalAlpha = Math.max(0, s.a) * (0.12 + 0.06 * Math.sin(t * 2 + s.fase));
      ctx.fillStyle = s.nome === "raposaHostil" ? "#ff5a7a" : "#9ae8ff";
      this.m.px(Math.round(s.x - spr.w / 2) - 1, Math.round(s.y - spr.h + 2), spr.w + 2, spr.h - 2);
      if (s.estado === "uivando") { ctx.globalAlpha = 0.6; ctx.fillStyle = "#e0f8ff"; this.m.px(Math.round(s.x + s.dir * 18), Math.round(s.y - spr.h - 2), 1, 1); }
    }
    ctx.globalAlpha = 1;
  }

  quadroDragao(d) { return Math.floor(d.fase * (d.nivel === 4 || d.nivel === 5 ? 5 : 3)) % 4; }
  desenharDragao(d) {
    const novo = this.d3d.topo(d.nivel, this.quadroDragao(d));
    if (novo) { // Parte 14: o dragão novo, com o corpo ondulando (espiritual) ou batendo as asas (deserto)
      const ctx = this.m.ctx;
      if (!this.a.semSombra) { ctx.globalAlpha = 0.18; ctx.fillStyle = "#000"; this.m.px(Math.round(d.x - novo.w * 0.35), Math.round(d.y), Math.round(novo.w * 0.7), 3); }
      ctx.globalAlpha = 0.97;
      if (d.nivel < 4 || d.nivel >= 6) { ctx.shadowColor = soproDe(d.nivel)[1]; ctx.shadowBlur = 10; }
      this.a.blit(d.dir > 0 ? novo.d : novo.e, d.x - novo.w / 2, d.y - d.alt - novo.h / 2, novo.w, novo.h);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      return;
    }
    const ctx = this.m.ctx, spr = this.spr.dragoes[d.nivel], q = Math.floor(d.fase * 4) % 2;
    if (!spr) return; // os dragões novos só existem no desenho novo (aparecem assim que ele fica pronto)
    if (!this.a.semSombra) {
      ctx.globalAlpha = 0.18; ctx.fillStyle = "#000"; // sombra no chão
      this.m.px(Math.round(d.x - 14), Math.round(d.y), 28, 3);
    }
    ctx.globalAlpha = 0.95;
    this.a.blit(d.dir > 0 ? spr.d[q] : spr.e[q], d.x - spr.w / 2, d.y - d.alt - spr.h / 2, spr.w, spr.h);
    ctx.globalAlpha = 1;
  }

  desenharDemonio(spr, x, y, dir, fase, andando, sombra = true, pose = "p") {
    const novo = this.s3d.topo(spr.tipo, pose, spr);
    if (novo) { // Parte 13: o demônio redesenhado (os olhos já brilham no próprio desenho)
      if (sombra) this.a.sombraChao(x, y, Math.ceil(novo.w * 0.3));
      const ctx0 = this.m.ctx;
      ctx0.shadowColor = spr.info.chama[1];
      ctx0.shadowBlur = (spr.info.chefe ? 16 : 9) + 4 * Math.sin(fase * 4);
      const dy0 = andando ? 0 : (Math.sin(fase * 2.2) > 0.5 ? -1 : 0);
      this.a.blit(dir > 0 ? novo.d : novo.e, Math.round(x - novo.w / 2), Math.round(y - novo.h + 1 + dy0), novo.w, novo.h);
      ctx0.shadowBlur = 0;
      return;
    }
    const dy = andando ? -Math.round(Math.abs(Math.sin(fase * 7)) * 1.5) : (Math.sin(fase * 2.2) > 0.5 ? -1 : 0);
    if (sombra) this.a.sombraChao(x, y, Math.ceil(spr.w * 0.32));
    const X = Math.round(x - spr.w / 2), Y = Math.round(y - spr.h + 1 + dy);
    // brilho da cor das chamas em volta do corpo, para o demônio não sumir no chão escuro
    const ctx0 = this.m.ctx;
    ctx0.shadowColor = spr.info.chama[1];
    ctx0.shadowBlur = (spr.info.chefe ? 16 : 9) + 4 * Math.sin(fase * 4);
    this.a.blit(dir > 0 ? spr.d : spr.e, X, Y, spr.w, spr.h);
    ctx0.shadowBlur = 0;
    // olhos acesos piscando de leve
    const ctx = this.m.ctx, a = ctx.globalAlpha;
    ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(fase * 3));
    ctx.fillStyle = spr.info.olho;
    for (const [ox, oy] of spr.olhos) this.m.px(dir > 0 ? X + ox : X + spr.w - 1 - ox, Y + oy - 1, 1, 1);
    ctx.globalAlpha = a;
  }

  desenharSerpente(s, t) {
    const ctx = this.m.ctx, a = ctx.globalAlpha;
    for (let i = s.corpo.length - 1; i >= 0; i -= 1) {
      const p = s.corpo[i], prox = s.corpo[Math.max(0, i - 1)];
      const ang = Math.atan2(p.y - prox.y, p.x - prox.x) + Math.PI / 2;
      const onda = Math.sin(t * 4 - i * 0.5) * 2;
      const x = p.x + Math.cos(ang) * onda, y = p.y + Math.sin(ang) * onda - 2;
      const r = i < 3 ? 3 : 3 - i / 13;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = i % 3 === 0 ? "#5ab8d0" : "#7ad8e8";
      this.m.px(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
      ctx.fillStyle = "#c8f8ff";
      this.m.px(Math.round(x - r + 1), Math.round(y - r), Math.max(1, Math.round(r)), 1);
    }
    // cabeça
    const hx = Math.round(s.x), hy = Math.round(s.y - 2);
    ctx.fillStyle = "#3a98b8"; this.m.px(hx - 3, hy - 3, 7, 6);
    ctx.fillStyle = "#e8ffff"; this.m.px(hx - 2, hy - 2, 1, 1); this.m.px(hx + 2, hy - 2, 1, 1);
    if (Math.sin(t * 5 + s.fase) > 0.7) { ctx.fillStyle = "#ff4a6a"; this.m.px(hx + Math.round(Math.cos(s.ang) * 5), hy + Math.round(Math.sin(s.ang) * 4), 1, 1); }
    ctx.globalAlpha = a;
  }

  // céu: dragões, chamas, fogos-fátuos e o nome dos chefes quando o jogador chega perto
  desenharAr(t) {
    const ctx = this.m.ctx;
    for (const q of this.particulas) {
      const vida = q.vida / q.max, a = Math.min(1, (1 - vida) * 2.5);
      if (q.k === "chama") {
        const cor = vida < 0.3 ? q.cor[0] : vida < 0.65 ? q.cor[1] : q.cor[2];
        ctx.globalAlpha = a;
        if (q.negro) { ctx.fillStyle = "#8a0a0a"; this.m.px(Math.round(q.x) - 1, Math.round(q.y), 3, 1); }
        ctx.fillStyle = cor;
        this.m.px(Math.round(q.x), Math.round(q.y), vida < 0.4 ? 2 : 1, vida < 0.4 ? 2 : 1);
        if (q.toxico && vida > 0.6) { ctx.fillStyle = "#c8ff7a"; this.m.px(Math.round(q.x) + 2, Math.round(q.y) - 2); } // bolhinhas tóxicas
      } else if (q.k === "sopro") {
        ctx.globalAlpha = a;
        ctx.fillStyle = vida < 0.3 ? q.cor[0] : vida < 0.6 ? q.cor[1] : q.cor[2];
        const tam = 1 + Math.floor(vida * 3);
        this.m.px(Math.round(q.x), Math.round(q.y), tam, tam);
      } else if (q.k === "faisca") {
        ctx.globalAlpha = a;
        ctx.fillStyle = vida < 0.4 ? "#ffffff" : "#8ad8ff";
        this.m.px(Math.round(q.x), Math.round(q.y));
      } else if (q.k === "brasa") {
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = vida < 0.5 ? "#ffb040" : "#e8501a";
        this.m.px(Math.round(q.x + Math.sin(q.vida * 4) * 2), Math.round(q.y));
      } else if (q.k === "fatuo") {
        const brilho = Math.min(1, q.vida, (q.max - q.vida)) * (0.6 + 0.4 * Math.sin(t * 6 + q.s * 30));
        ctx.globalAlpha = brilho * 0.25; ctx.fillStyle = q.cor[2];
        this.m.px(Math.round(q.x) - 2, Math.round(q.y) - 3, 5, 6);
        ctx.globalAlpha = brilho * 0.8; ctx.fillStyle = q.cor[1];
        this.m.px(Math.round(q.x) - 1, Math.round(q.y) - 2, 3, 4);
        ctx.globalAlpha = brilho; ctx.fillStyle = q.cor[0];
        this.m.px(Math.round(q.x), Math.round(q.y) - 1, 1, 2);
      }
    }
    ctx.globalAlpha = 1;
    for (const d of this.dragoes) this.desenharDragao(d);
    this.desenharHabitats(t);
    this.desenharNomes();
  }

  desenharNomes() {
    const ctx = this.m.ctx, m = this.m;
    for (const c of this.chefes) {
      const dist = Math.hypot(m.vis.x * 16 + 8 - c.x, m.vis.y * 16 + 13 - c.y) / 16;
      if (dist > 5) continue;
      const spr = this.spr.demonios[c.tipo], nome = spr.info.nome;
      ctx.globalAlpha = Math.min(1, (5 - dist) * 1.5);
      ctx.font = "bold 15px monospace";
      ctx.textAlign = "left";
      const larg = ctx.measureText(nome).width + 16;
      const X = c.x * 3 - larg / 2, Y = c.varanda ? c.y * 3 + 10 : (c.y - spr.h - 6) * 3 - 24; // o do Rei fica embaixo da varanda
      ctx.fillStyle = "rgba(30,4,8,.88)"; ctx.fillRect(X, Y, larg, 24);
      ctx.strokeStyle = "#a8201a"; ctx.lineWidth = 2; ctx.strokeRect(X + 1, Y + 1, larg - 2, 22);
      ctx.fillStyle = "#ffd0c0"; ctx.fillText(nome, X + 8, Y + 17);
      ctx.globalAlpha = 1;
    }
  }
}

// névoas: enxofre vermelho nas Trilhas, fumaça escura no Reino, névoa azulada na Floresta Espiritual
export const NEVOAS = [
  { zona: "trilhas", cor: [210, 70, 40], max: 120, escala: [40, 26], vel: 0.06, peso: "demoniaco" },
  { zona: "reino", cor: [60, 14, 18], max: 140, escala: [50, 30], vel: 0.04, peso: "demoniaco" },
  { zona: "espiritual", cor: [190, 225, 255], max: 90, escala: [46, 30], vel: 0.035, peso: "espiritual" },
  { zona: "fogo", cor: [255, 140, 40], max: 110, escala: [44, 28], vel: 0.05, peso: "fogo" },
  { zona: "planalto", cor: [40, 48, 70], max: 120, escala: [56, 34], vel: 0.07, peso: "tempestade" },
];
export { ruido as ruidoSobrenatural };
export { criarDemonio, criarRaposa, criarLobo, criarGolem, criarDragao, DEMONIOS };
