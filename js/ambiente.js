// Vida no mapa: animais andando, voando e nadando, partículas (neve, cinzas, folhas,
// poeira, vaga-lumes), sombras de nuvens e o "clima" de cada bioma.
// É tudo enfeite: nenhum desses bichos batalha nem muda regra do jogo.
//
// Coordenadas: tudo aqui está em "pixels de arte" do mundo (16 por tile).
// O mapa amplia 3x na hora de desenhar (this.m.px faz isso).

import { aj, qual } from "./ajustes.js";
import { spriteCriatura } from "./sprites.js";
import { Sobrenatural, NEVOAS } from "./sobrenatural.js";
import { Bichos3D, TEM_3D } from "./bichos3d.js";

// ---------- Utilidades ----------
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hash2(x, y, s) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function ruido2(x, y, s) { // ruído suave (para a névoa)
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function criarSprite(linhas, paleta) {
  const w = Math.max(...linhas.map((l) => l.length));
  const desenhar = (espelho) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = linhas.length;
    const ctx = c.getContext("2d");
    linhas.forEach((linha, y) => [...linha].forEach((ch, x) => {
      if (ch === "." || !paleta[ch]) return;
      ctx.fillStyle = paleta[ch];
      ctx.fillRect(espelho ? w - 1 - x : x, y, 1, 1);
    }));
    return c;
  };
  return { d: desenhar(false), e: desenhar(true), w, h: linhas.length };
}

function criarSombra(spr) { // silhueta escura do sprite (para os bichos voando)
  const c = document.createElement("canvas");
  c.width = spr.w; c.height = spr.h;
  const ctx = c.getContext("2d");
  ctx.drawImage(spr.d, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// ---------- Sprites dos bichos (virados para a direita) ----------
const ARTE = {
  // ---------- Parte 13: bichos do deserto ----------
  camelo: [[
    "............KKK..",
    "...........KcceK.",
    "...........KcccKK",
    "....KKK....KcK...",
    "...KcccK...KcK...",
    "..KccccccKKccK...",
    ".KccccccccccccK..",
    "KtcccccccccccsK..",
    "K.KsccccccccsK...",
    "...KsKKKKKKsK....",
    "...KcK....KcK....",
    "...KcK....KcK....",
    "...KcK....KcK....",
    "...KKK....KKK....",
  ], { K: "#4a3018", c: "#c89a5a", s: "#9a7038", t: "#7a5428", e: "#000000" }],
  cavalo: [[
    "............KK..",
    "...........KhhK.",
    "..........KMhheK",
    "..........KMhhhK",
    "...KKKKKKKMhKKK.",
    "..KhhhhhhhhhK...",
    ".KhhhhhhhhhhK...",
    "MKhhhhhhhhhsK...",
    "M.KshhhhhhsK....",
    "M..KhK..KhK.....",
    "...KhK..KhK.....",
    "...KhK..KhK.....",
    "...KKK..KKK.....",
  ], { K: "#2a1a0e", h: "#a8642a", s: "#7a4418", M: "#2a1a10", e: "#000000" }],
  avestruz: [[
    "........KK..",
    ".......KggK.",
    ".......KgeKy",
    "........KgK.",
    "........KgK.",
    "........KgK.",
    "...KKKKKKgK.",
    "..KbbbbbbbK.",
    ".KbbbbbbbbK.",
    "KwbbbbbbbK..",
    ".KwbbbbbK...",
    "...KpKKpK...",
    "...KpK.KpK..",
    "...KpK..KpK.",
    "..KKK...KKK.",
  ], { K: "#1a1410", b: "#2a2420", w: "#f0ece0", g: "#c8a8a0", p: "#d89a8a", y: "#e8b070", e: "#000000" }],
  ema: [[
    "......KK..",
    ".....KggK.",
    ".....KgeKy",
    "......KgK.",
    "......KgK.",
    "..KKKKKgK.",
    ".KbbbbbbK.",
    "KbbbbbbbK.",
    ".KbbbbbK..",
    "..KpKKpK..",
    "..KpK.KpK.",
    ".KKK..KKK.",
  ], { K: "#2a2218", b: "#8a7e6a", g: "#a89a84", p: "#9a8a6a", y: "#d8a860", e: "#000000" }],

  coelho: [[
    "........KK...",
    ".......KwpK..",
    ".......KwpK..",
    "........KwK..",
    "......KKwwKK.",
    ".....KwwwweK.",
    "..KKKwwwwwwwK",
    ".KwwwwwwwwwK.",
    "KtwwwwwwwsK..",
    ".KswwwwssK...",
    "..KKKKKKKK...",
  ], { K: "#4a3428", w: "#dccbb2", s: "#a88f72", p: "#e89aa0", e: "#1a1010", t: "#ffffff" }],

  esquilo: [[
    ".KKK.......",
    "KOOOK..KK..",
    "KOooOKKooK.",
    "KOooOKoooeK",
    ".KOOKoooooK",
    "..KKKocccK.",
    "....KoccoK.",
    "....KKoKoK.",
    ".....KK.KK.",
  ], { K: "#3a2214", o: "#b8662a", O: "#d98a44", c: "#f0d2a0", e: "#120a06" }],

  lagarto: [[
    "........KKK.",
    "KK....KKGGeK",
    ".KKKKKGgggGK",
    "....KgKKgKK.",
    "....K...K...",
  ], { K: "#4a3410", g: "#c9a040", G: "#e6cc6a", e: "#000000" }],
  lagarto2: [[
    "........KKK.",
    "KK....KKGGeK",
    ".KKKKKGgggGK",
    "...KgK.KgK..",
    "..K.....K...",
  ], { K: "#4a3410", g: "#c9a040", G: "#e6cc6a", e: "#000000" }],

  pinguim: [[
    "..KKKK..",
    ".KbbbbK.",
    "KbweewbK",
    "KbwyywbK",
    "KbwwwwbK",
    "KbwwwwbK",
    "KbwwwwbK",
    ".KwwwwK.",
    "..yKKy..",
  ], { K: "#141820", b: "#2a3040", w: "#f4f6fa", y: "#f0a020", e: "#000000" }],

  pato: [[
    "......KK..",
    ".....KggK.",
    ".....KgeyK",
    ".KK..KgK..",
    "KwsKKKwwK.",
    "KwwwwwwwsK",
    ".KsssssK..",
  ], { K: "#1a1a10", g: "#2a7a3a", y: "#f0a020", w: "#efe6d0", s: "#b8a888", e: "#000000" }],

  peixe: [[
    "K.KKK.",
    "KKoowK",
    "K.KKK.",
  ], { K: "#5a2a10", o: "#e8783a", w: "#f8d0a0" }],

  rolo: [[
    "..bdbb..",
    ".bd..db.",
    "bd.bd.db",
    "b.d..b.d",
    "d.b..d.b",
    "bd.db.db",
    ".bd..bd.",
    "..bbdb..",
  ], { b: "#b08c5e", d: "#6e5434" }],

  passaroA: [["K.....K", ".K...K.", "..KKK..", "...K..."], { K: "#2a2a34" }],
  passaroM: [[".......", "KKKKKKK", "..KKK..", "...K..."], { K: "#2a2a34" }],
  passaroB: [["...K...", "..KKK..", ".K...K.", "K.....K"], { K: "#2a2a34" }],

  abutre: [[
    ".....KKK.....",
    "KKKKKKdKKKKKK",
    ".KKKKdddKKKK.",
    "..K..KdK..K..",
    "......K......",
  ], { K: "#2a1e18", d: "#6a4a34" }],
  abutreB: [[
    "KK.........KK",
    ".KKK.KKK.KKK.",
    "...KKdddKK...",
    ".....KdK.....",
    "......K......",
  ], { K: "#2a1e18", d: "#6a4a34" }],

  morcegoA: [["K.K...K.K", "KKKK.KKKK", ".KKKKKKK.", "...K.K..."], { K: "#1a1020" }],
  morcegoB: [["...KKK...", ".KKKKKKK.", "KK.K.K.KK", "K.......K"], { K: "#1a1020" }],

  cervo: [[
    "...........K.K..",
    "...........KKK.K",
    "............KKK.",
    "...........KccK.",
    "...........KcceK",
    "......KKKKKKccnK",
    ".KKKKKccccccKKK.",
    "KcwccccwccccK...",
    "KccccwccccbcK...",
    ".KccccccbbbK....",
    "..KcK.KcKKcK....",
    "..KcK.KcKKcK....",
    "..KK..KK.KK.....",
  ], { K: "#3a2214", c: "#a86a34", w: "#f0e0c0", b: "#d8b080", e: "#000000", n: "#2a1a10" }],
  cervoBebe: [[
    "................",
    "................",
    "................",
    "................",
    "......KKKKK.....",
    ".KKKKKcccccK....",
    "KcwccccwccccKK..",
    "KccccwccccbcKcK.",
    ".KccccccbbbKccK.",
    "..KcK.KcKKcKccK.",
    "..KcK.KcKKcKcceK",
    "..KK..KK.KK.KcnK",
    ".............KK.",
  ], { K: "#3a2214", c: "#a86a34", w: "#f0e0c0", b: "#d8b080", e: "#000000", n: "#2a1a10" }],
  alce: [[
    "..........AA..AA..",
    "..........AAAAAA..",
    "...........AAAA...",
    "...........KbbK...",
    "..........KbbbbK..",
    "..........KbbbebK.",
    "....KKKKKKbbbbbbnK",
    "KKKKbbbbbbbbbKKKK.",
    "KbbbbbbbbbbbbK....",
    "KbbbbbbbbbbbdK....",
    ".KbbbbbbbbbddK....",
    ".KbbK.KbK.KbbK....",
    ".KbbK.KbK.KbbK....",
    ".KbK..KbK..KbK....",
    ".KK...KK...KK.....",
  ], { K: "#1e120a", b: "#5a3a22", d: "#3e2816", A: "#cbb48e", e: "#000000", n: "#1a0e08" }],
  alceBebe: [[
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "....KKKKKKK.......",
    "KKKKbbbbbbbKK.....",
    "KbbbbbbbbbbbbK....",
    "KbbbbbbbbbbbbKK...",
    "KbbbbbbbbbbbdKbK..",
    ".KbbbbbbbbbddKbbK.",
    ".KbbK.KbK.KbbKbbAA",
    ".KbbK.KbK.KbbKbbeA",
    ".KbK..KbK..KbKbbnK",
    ".KK...KK...KK.KKK.",
  ], { K: "#1e120a", b: "#5a3a22", d: "#3e2816", A: "#cbb48e", e: "#000000", n: "#1a0e08" }],
  cobra: [[
    "..KKKK....",
    ".KgGGgK...",
    "KgKKKKgKKK",
    "KgK..KgGGe",
    ".KgGGgKKKK",
    "..KKKK....",
  ], { K: "#1a2410", g: "#5a7a2a", G: "#8aa83a", e: "#f0d020" }],
  picapau: [[
    ".RR..",
    "KRRK.",
    "KwKyy",
    "KwwK.",
    "KbwK.",
    "KbbK.",
    ".KbK.",
    "..K..",
  ], { R: "#d8342c", K: "#141414", w: "#f4f4f0", y: "#e0b040", b: "#2a2a2a" }],
  passarinhoChao: [[
    "..KK..",
    ".KbbKy",
    "KbbbbK",
    ".KccK.",
    "..KK..",
  ], { K: "#2a1a10", b: "#8a5a2a", c: "#d8b080", y: "#e0a020" }],

  // O Vulto dos Picos: uma criatura enorme vista de longe, no alto das rochas nevadas.
  // Só uma silhueta escura (os olhos são desenhados à parte, brilhando).
  vulto: [[
    "....K........K....",
    "....KK......KK....",
    ".....KK.KK.KK.....",
    "......KKKKKK......",
    ".....KKKKKKKK.....",
    ".....KKKKKKKK.....",
    "....KKKKKKKKKK.K..",
    "..KKKKKKKKKKKKKK..",
    ".KKKKKKKKKKKKKKKK.",
    "KKKKKKKKKKKKKKKKKK",
    "KKK.KKKKKKKKKK.KKK",
    "KK..KKKKKKKKKK..KK",
    "KK..KKKKKKKKKK..KK",
    "KK.KKKKKKKKKKKK.KK",
    "KK.KKKKKKKKKKKK.KK",
    "KK..KKKKKKKKKK..KK",
    ".KK.KKKKKKKKKK.KK.",
    ".KK..KKKKKKKK..KK.",
    ".K.K.KKKKKKKK.K.K.",
    ".....KKKKKKKK.....",
    ".....KKK..KKK.....",
    ".....KKK..KKK.....",
    "....KKKK..KKKK....",
    "...KKKKK..KKKKK...",
  ], { K: "#1a1f2c" }],
  vultoPasso: [[
    "....K........K....",
    "....KK......KK....",
    ".....KK.KK.KK.....",
    "......KKKKKK......",
    ".....KKKKKKKK.....",
    ".....KKKKKKKK.....",
    "....KKKKKKKKKK.K..",
    "..KKKKKKKKKKKKKK..",
    ".KKKKKKKKKKKKKKKK.",
    "KKKKKKKKKKKKKKKKKK",
    "KKK.KKKKKKKKKK.KKK",
    "KK..KKKKKKKKKK..KK",
    "KK..KKKKKKKKKK..KK",
    "KK.KKKKKKKKKKKK.KK",
    "KK.KKKKKKKKKKKK.KK",
    "KK..KKKKKKKKKK..KK",
    ".KK.KKKKKKKKKK.KK.",
    ".KK..KKKKKKKK..KK.",
    ".K.K.KKKKKKKK.K.K.",
    ".....KKKKKKKK.....",
    ".....KKK...KKK....",
    "....KKK....KKK....",
    "....KKK.....KKK...",
    "...KKKK.....KKKK..",
  ], { K: "#1a1f2c" }],
};

// Grazius (o lagarto venenoso do deserto): do amarelo ao vermelho; roxo e azul são raros
const GRAZIUS = [["...........KKKK.", "KK.....KKKKggggK", ".KKKKKKgGgGgGgeK", "...KKgGgGgGgKKK.", "....KgK....KgK..", "....KK.....KK..."], ["...........KKKK.", "KK.....KKKKggggK", ".KKKKKKgGgGgGgeK", "...KKgGgGgGgKKK.", "...KgK......KgK.", "...KK.......KK.."]];
const CORES_GRAZIUS = [["#e8c040", "#4a2a12"], ["#e88a30", "#3a2010"], ["#d83a2a", "#2a1210"], ["#8a4ad8", "#f0d040"], ["#3a8ae8", "#f0e0a0"]];

const CORES_BORBOLETA = [["#ffd84a", "#e8a020"], ["#ffffff", "#c8d0e0"], ["#ff9a4a", "#c85a1a"], ["#8ab8ff", "#4a70d0"], ["#ff9ad0", "#d05a9a"]];

function criarSprites() {
  const s = {};
  for (const [nome, [linhas, paleta]] of Object.entries(ARTE)) s[nome] = criarSprite(linhas, paleta);
  s.borboletas = CORES_BORBOLETA.map(([c, d]) => [
    criarSprite(["cc.cc", "cdKdc", ".cKc."], { c, d, K: "#2a1a10" }),
    criarSprite([".cKc.", ".dKd.", "..K.."], { c, d, K: "#2a1a10" }),
  ]);
  for (const n of ["passaroA", "passaroM", "passaroB", "abutre", "abutreB", "morcegoA", "morcegoB"]) s[n].sombra = criarSombra(s[n]);
  s.nuvens = [0, 1, 2, 3].map(criarNuvem);
  s.grazius = CORES_GRAZIUS.map(([g, G]) => GRAZIUS.map((l) => criarSprite(l, { K: "#1a0e06", g, G, e: "#000000" })));
  return s;
}

function criarNuvem(semente) { // sombra de nuvem: bolhas unidas, borda em pixel
  const w = 56 + semente * 8, hh = 26 + (semente % 2) * 6;
  const c = document.createElement("canvas");
  c.width = w; c.height = hh;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000";
  const bolhas = [];
  for (let i = 0; i < 6; i++) {
    const r = 7 + ((semente * 7 + i * 13) % 6);
    bolhas.push([r + ((w - 2 * r) * i) / 5, hh / 2 + Math.sin(i * 2.1 + semente) * (hh / 2 - r), r]);
  }
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      if (bolhas.some(([bx, by, r]) => (x - bx) ** 2 + ((y - by) * 1.4) ** 2 < r * r)) ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

// ---------- Biomas ----------
// Pesos de cada ambiente em volta do jogador (0 a 1). Usados pelos sons, partículas e tons.
const SOLO_PARA_AMBIENTE = { 0: "campo", 5: "campo", 1: "floresta", 2: "deserto", 3: "gelo", 4: "vulcao", 7: "vulcao",
  8: "espiritual", 9: "demoniaco", 10: "demoniaco", 11: "demoniaco",
  12: "selva", 14: "tempestade", 15: "pedra", 16: "fogo", 17: "deserto", 18: "pedra" };
export const AMBIENTES = ["campo", "floresta", "deserto", "gelo", "vulcao", "agua", "espiritual", "demoniaco", "selva", "tempestade", "pedra", "fogo"];

const TONS = { // leve "filtro" de cor de cada lugar
  floresta: [8, 40, 22, 0.16],
  gelo: [120, 170, 255, 0.07],
  vulcao: [120, 28, 8, 0.13],
  deserto: [255, 196, 110, 0.07],
  espiritual: [70, 150, 255, 0.12],
  demoniaco: [120, 0, 10, 0.2],
  tempestade: [20, 28, 60, 0.3],
  fogo: [255, 110, 20, 0.12],
  selva: [30, 120, 50, 0.04],
  pedra: [110, 100, 140, 0.05],
};

// ---------- Tipos de bicho ----------
// habitat: letras do mapa onde ele pode ficar. bioma: peso que controla quantos aparecem.
const TAM_CRIATURA = 66; // 22 pixels de arte, com 3 pontos cada
// A toca do grazius. Saindo: espera, põe só o focinho para fora, olha em volta e aí sai de vez.
// Entrando: mergulha a cabeça, para um instante com o rabo de fora e some em dois empurrões.
export const TEMPO_TOCA = { saindo: 2.8, entrando: 1.15 };
const MEIO_CORPO = 9; // do meio do corpo até a ponta do focinho, em pixels de arte
const PASSOS_TOCA = { saindo: [[0, 0], [0.1, 0], [0.24, 0.3], [0.52, 0.34], [0.6, 0.27], [0.66, 0.36], [1, 1]], entrando: [[0, 1], [0.34, 0.52], [0.5, 0.46], [0.74, 0.16], [0.84, 0.13], [1, 0]] };
export function foraDaToca(b) { // quanto do corpo está para fora do buraco: 0 (nada) a 1 (inteiro)
  const q = Math.min(1, Math.max(0, 1 - b.timer / TEMPO_TOCA[b.estado])), l = PASSOS_TOCA[b.estado];
  let i = 1;
  while (i < l.length - 1 && q > l[i][0]) i++;
  const [a, x] = l[i - 1], [c, y] = l[i], t = (q - a) / (c - a);
  return x + (y - x) * t * t * (3 - 2 * t);
}

const TIPOS = {
  coelho: { bioma: "campo", max: 3, habitat: "G", vel: 26, fuga: 52, foge: 3.2, anda: "salta", lago: true },
  esquilo: { bioma: "floresta", max: 2, habitat: "F", vel: 30, fuga: 60, foge: 2.6, anda: "corre", som: "esquilo", lago: true },
  // lago: também vão ao Bebedouro das Matas beber água e descansar na sombra
  cervo: { bioma: "campo", max: 2, habitat: "G", vel: 20, fuga: 72, foge: 4, anda: "trota", som: "cervo", lago: true, raro: 0.5 },
  alce: { bioma: "floresta", max: 1, habitat: "F", vel: 14, fuga: 48, foge: 3.6, anda: "trota", som: "alce", lago: true, raro: 0.5 },
  passarinhoChao: { bioma: "campo", max: 4, habitat: "GF", vel: 12, fuga: 20, foge: 2.6, anda: "pula", lago: true, soLago: true, voaAoFugir: true, som: "passarinho" },
  lagarto: { bioma: "deserto", max: 3, habitat: "D.", vel: 40, fuga: 75, foge: 2.4, anda: "corre" },
  pinguim: { bioma: "gelo", max: 4, habitat: "N.", vel: 7, fuga: 14, foge: 2, anda: "ginga", som: "pinguim" },
  pato: { bioma: "agua", max: 3, agua: true, vel: 5, som: "pato" },
  peixe: { bioma: "agua", max: 1, agua: true, pula: true },
  borboleta: { bioma: "campo", max: 5, habitat: "G", voa: "borboleta" },
  passaro: { bioma: "campo", max: 1, voa: "bando", raro: 0.15, som: "passarinho" },
  passaroF: { bioma: "floresta", max: 1, voa: "bando", raro: 0.05, som: "passarinho" },
  abutre: { bioma: "deserto", max: 1, voa: "circula", raro: 0.15, som: "abutre" },
  morcego: { bioma: "vulcao", max: 3, habitat: "VL", voa: "morcego", som: "morcego" },
  rolo: { bioma: "deserto", max: 1, rola: true, raro: 0.12 },
  // Parte 13: bichos novos do Deserto Dourado e do Mar de Dunas (só enfeite por enquanto)
  camelo: { bioma: "deserto", max: 2, habitat: "Dd.", vel: 9, fuga: 22, foge: 2.2, anda: "trota", raro: 0.5 },
  cavalo: { bioma: "deserto", max: 2, habitat: "Dd.", vel: 20, fuga: 80, foge: 3.6, anda: "trota", raro: 0.35, som: "cervo" },
  avestruz: { bioma: "deserto", max: 2, habitat: "Dd.", vel: 26, fuga: 95, foge: 3.6, anda: "corre", raro: 0.45 },
  ema: { bioma: "deserto", max: 3, habitat: "Dd.", vel: 24, fuga: 85, foge: 3.2, anda: "corre", raro: 0.45 },
  grazius: { bioma: "deserto", max: 2, habitat: "Dd", vel: 12, fuga: 46, foge: 2.6, anda: "corre", toca: true, som: "sibilo" },
};

export class Ambiente {
  constructor(mapa, som, criaturas = {}) {
    this.m = mapa;
    this.som = som;
    this.criaturas = criaturas;
    this.sprCriaturas = new Map();
    this.relogioSelvagens = 0;
    this.spr = criarSprites();
    // as criaturas são desenhadas uma a uma nas folgas do navegador, ainda na capa: nenhuma nasce segurando o jogo
    const fila = Object.keys(criaturas).flatMap((e) => [[e, 0], [e, 1]]), folga = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 60);
    const passo = () => { const [e, q] = fila.shift() || []; if (!e) return; spriteCriatura(e, criaturas[e], TAM_CRIATURA, q); if (q) this.spriteCriatura(e); folga(passo); };
    folga(passo);
    this.b3d = new Bichos3D(); // Parte 12: os animais redesenhados
    setTimeout(() => { for (const n of TEM_3D) this.spr3d(n); }, 1200); // a oficina já vai pintando, para nenhum aparecer com o desenho antigo
    this.bichos = [];
    this.particulas = [];
    this.pesos = Object.fromEntries(AMBIENTES.map((a) => [a, a === "campo" ? 1 : 0]));
    this.alvo = { ...this.pesos };
    this.ultimoTile = null;
    this.regiao = "";
    this.relogioSpawn = 0;
    this.relogioVulto = rnd(15, 30); // o Vulto dos Picos é raro
    const W = mapa.m.largura * 16, H = mapa.m.altura * 16;
    this.nuvens = Array.from({ length: 14 }, (_, i) => ({ x: rnd(W), y: rnd(H), v: rnd(3, 6), spr: i % 4 }));
    this.sob = new Sobrenatural(this); // seres das terras novas (Parte 9)
    this.tormenta = { k: 0, alvo: 0, timer: rnd(35, 70), dur: 0 }; // Parte 13: tempestade de areia
    this.redemoinhos = [];
    this.relogioRedemoinho = rnd(6, 15);
  }

  // Redemoinhos de poeira andando sozinhos pela areia
  atualizarRedemoinhos(dt) {
    this.relogioRedemoinho -= dt;
    if (this.relogioRedemoinho <= 0) {
      this.relogioRedemoinho = rnd(8, 20);
      const v = this.vista;
      if (this.pesos.deserto > 0.5 && this.redemoinhos.length < 2) {
        for (let i = 0; i < 8; i++) {
          const x = rnd(v.x0 + 30, v.x1 - 30), y = rnd(v.y0 + 30, v.y1 - 20);
          if (!"Dd".includes(this.tileEm(x, y)) || Math.hypot(x - this.jx, y - this.jy) < 50) continue;
          this.redemoinhos.push({ x, y, vx: rnd(-14, 14), vy: rnd(-6, 6), vida: 0, max: rnd(7, 13), fase: rnd(10) });
          break;
        }
      }
    }
    this.redemoinhos = this.redemoinhos.filter((r) => {
      r.vida += dt; r.fase += dt;
      r.x += (r.vx + Math.sin(r.fase * 0.9) * 10) * dt; r.y += (r.vy + Math.cos(r.fase * 0.7) * 5) * dt;
      if (Math.random() < dt * 6) this.particulas.push(this.novaParticula("poeira", { x0: r.x - 4, x1: r.x + 4, y0: r.y - 2, y1: r.y }));
      return r.vida < r.max && "Dd.".includes(this.tileEm(r.x, r.y));
    });
  }

  desenharRedemoinhos(t) {
    const ctx = this.m.ctx;
    for (const r of this.redemoinhos) {
      const a = Math.min(1, r.vida, r.max - r.vida);
      for (let j = 0; j < 20; j++) { // funil: estreito embaixo, largo em cima, girando
        const raio = 1.5 + j * 0.6, y = r.y - j * 1.6, cx = r.x + Math.sin(r.fase * 2 + j * 0.25) * j * 0.25;
        for (let q = 0; q < 4; q++) {
          const ang = r.fase * 9 - j * 0.45 + q * 1.5708, frente = Math.sin(ang) > 0;
          ctx.fillStyle = frente ? `rgba(252,240,214,${(a * 0.9).toFixed(2)})` : `rgba(140,98,50,${(a * 0.7).toFixed(2)})`;
          this.m.px(Math.round(cx + Math.cos(ang) * raio), Math.round(y), 2, 1);
        }
      }
      ctx.fillStyle = `rgba(0,0,0,${(a * 0.12).toFixed(2)})`; this.m.px(Math.round(r.x - 4), Math.round(r.y), 8, 2);
    }
  }

  // Tempestade de areia: de vez em quando, no deserto, o vento levanta a areia e cobre tudo
  atualizarTormenta(dt) {
    const tm = this.tormenta, noDeserto = this.pesos.deserto > 0.45 && aj.tempestade;
    if (tm.alvo) {
      tm.dur -= dt;
      if (tm.dur <= 0 || !noDeserto) { tm.alvo = 0; tm.timer = rnd(70, 150); }
    } else if (noDeserto) {
      tm.timer -= dt;
      if (tm.timer <= 0) { tm.alvo = 1; tm.dur = rnd(18, 30); }
    }
    tm.k += ((tm.alvo && noDeserto ? 1 : 0) - tm.k) * Math.min(1, dt * (tm.alvo ? 0.35 : 0.6));
    if (tm.k < 0.002) tm.k = 0;
  }

  // ---------- Atualização ----------
  atualizar(dt, t) {
    const m = this.m;
    this.calcularPesos();
    for (const a of AMBIENTES) this.pesos[a] += (this.alvo[a] - this.pesos[a]) * Math.min(1, dt * 1.5);
    this.atualizarTormenta(dt);
    this.atualizarRedemoinhos(dt);
    this.som?.ambiente(this.tormenta.k ? { ...this.pesos, tormenta: this.tormenta.k } : aj.tempestade ? this.pesos : { ...this.pesos, tempestade: 0 }, dt);

    this.jx = m.vis.x * 16 + 8; this.jy = m.vis.y * 16 + 13;
    const c = m.cam; // câmera em pixels de arte
    this.vista = { x0: c.x - 48, y0: c.y - 48, x1: c.x + c.w + 48, y1: c.y + c.h + 48 };

    this.relogioSpawn -= dt;
    if (this.relogioSpawn <= 0) { this.relogioSpawn = 0.35; this.tentarSpawn(); }
    this.sob.atualizar(dt, t);
    this.vigiarVulto(dt);
    this.vigiarSelvagens(dt);
    this.atualizarFixos(dt, t);
    this.vigiarOlhos(dt);
    this.vigiarPegadas(dt);

    this.bichos = this.bichos.filter((b) => this.atualizarBicho(b, dt, t));
    this.vigiarEncostos();
    this.atualizarParticulas(dt, t);
    const W = m.m.largura * 16;
    for (const n of this.nuvens) { n.x += n.v * dt; if (n.x > W + 80) n.x = -80; }
  }

  calcularPesos() {
    const m = this.m, px = m.pos.x, py = m.pos.y;
    const chave = `${px},${py}`;
    if (chave === this.ultimoTile) return;
    this.ultimoTile = chave;
    const conta = Object.fromEntries(AMBIENTES.map((a) => [a, 0]));
    let terra = 0;
    const R = 5;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const x = px + dx, y = py + dy;
        if (!m.dentro(x, y)) continue;
        const ch = m.tile(x, y);
        if ("~=wY".includes(ch)) { conta.agua += 1 / (1 + Math.hypot(dx, dy) * 0.25); continue; }
        const a = SOLO_PARA_AMBIENTE[m.soloT[y][x]];
        if (a) { conta[a]++; terra++; }
      }
    }
    for (const a of AMBIENTES) this.alvo[a] = a === "agua" ? Math.min(1, conta.agua / 14) : terra ? conta[a] / terra : 0;
    this.regiao = this.nomeDaRegiao(px, py);
  }

  nomeDaRegiao(x, y) {
    let melhor = null, menor = Infinity;
    // nas terras novas, as zonas seguem o chão (não cabem numa elipse); lugares pequenos ainda valem
    const zona = this.sob?.zonaEm(x * 16 + 8, y * 16 + 8);
    const ZONAS = { espiritual: "Floresta Espiritual", trilhas: "Trilhas Demoníacas", desfiladeiro: "Desfiladeiro Demoníaco", reino: "Reino Infernal",
      selva: "Selva das Cachoeiras", planalto: "Planalto das Tempestades", pedra: "Rochedos de Cristal", fogo: "Campos de Chamas", dunas: "Mar de Dunas", deserto: "Deserto Dourado" };
    for (const r of this.m.m.regioes || []) {
      if (zona && (r.rx > 28 || Object.values(ZONAS).includes(r.nome))) continue;
      // dentro de mais de uma região, vale a menor (a vila ganha da floresta em volta dela)
      const d = ((x - r.x) / r.rx) ** 2 + ((y - r.y) / r.ry) ** 2;
      if (d < 1 && r.rx * r.ry < menor) { menor = r.rx * r.ry; melhor = r.nome; }
    }
    if (melhor || zona) return melhor || ZONAS[zona];
    // fora das elipses vale o chão em volta (a beira do vulcão não é "Campos Verdes")
    const CHAO = { vulcao: "Vulcão Rubro", gelo: "Picos Gelados", floresta: "Floresta Sombria" };
    return CHAO[Object.keys(CHAO).find((a) => this.alvo[a] > 0.5)] || "Campos Verdes";
  }

  // ---------- Nascimento dos bichos ----------
  tentarSpawn() {
    const nomes = Object.keys(TIPOS);
    const nome = escolher(nomes), tipo = TIPOS[nome];
    const peso = this.pesos[tipo.bioma];
    const lago = tipo.lago && this.lagoVisivel();
    if (tipo.soLago && !lago) return;
    if (peso < 0.15 && !lago) return;
    if (tipo.raro && Math.random() > tipo.raro) return;
    const qtd = this.bichos.filter((b) => b.nome === nome).length;
    const limite = Math.round(tipo.max * Math.min(1, peso * 1.3));
    if (qtd >= (lago ? Math.max(tipo.soLago ? tipo.max : 1, limite) : limite)) return;

    const v = this.vista;
    if (tipo.voa === "bando") return this.criarBando(nome, tipo);
    if (tipo.rola) return this.criarRolo(nome);
    if (tipo.toca) return this.criarGrazius(nome, tipo);
    for (let tentativa = 0; tentativa < 12; tentativa++) {
      let x = rnd(v.x0 + 24, v.x1 - 24), y = rnd(v.y0 + 24, v.y1 - 24);
      if (lago && (tipo.soLago || Math.random() < 0.6)) [x, y] = this.pontoNoLago(rnd(1.1, 1.9)); // perto da água
      if (Math.hypot(x - this.jx, y - this.jy) < 40) continue;
      if (tipo.agua ? !this.aguaFunda(x, y, tipo.pula ? 7 : 6) : !this.podeFicar(tipo, x, y)) continue;
      const b = { nome, tipo, x, y, dir: Math.random() < 0.5 ? 1 : -1, a: 0, fase: rnd(10), estado: "parado", timer: rnd(0.5, 3), vida: 0 };
      if (tipo.pula) Object.assign(b, { x0: x, dir: Math.random() < 0.5 ? 1 : -1, timer: rnd(0.2, 1.5), a: 1 });
      if (tipo.voa === "borboleta") Object.assign(b, { hx: x, hy: y, alt: rnd(6, 12), fx: rnd(0.6, 1.2), fy: rnd(0.8, 1.6), cor: Math.floor(rnd(CORES_BORBOLETA.length)) });
      if (tipo.voa === "circula") Object.assign(b, { cx: x, cy: y, ang: rnd(6.28), alt: 48, raio: rnd(36, 56) });
      if (tipo.voa === "morcego") Object.assign(b, { hx: x, hy: y, alt: rnd(14, 22), vx: 0, vy: 0 });
      this.bichos.push(b);
      return;
    }
  }

  criarBando(nome, tipo) {
    const v = this.vista;
    const lado = Math.random() < 0.5 ? 1 : -1;
    const x = lado > 0 ? v.x0 - 10 : v.x1 + 10, y = rnd(v.y0 + 40, v.y1 - 20);
    const n = Math.random() < 0.5 ? 1 : Math.floor(rnd(3, 6));
    const vy = rnd(-12, 12);
    for (let i = 0; i < n; i++) {
      const lin = Math.ceil(i / 2) * (i % 2 ? 1 : -1); // formação em V
      this.bichos.push({
        nome, tipo, x: x - lado * Math.abs(lin) * 9, y: y + lin * 8, vx: lado * rnd(52, 58), vy,
        alt: rnd(40, 52), fase: rnd(10), a: 1, dir: lado, vida: 0,
      });
    }
    this.somDe(tipo.som, x + lado * 60, y, 1.4);
  }

  criarRolo(nome) {
    const v = this.vista;
    for (let i = 0; i < 8; i++) {
      const y = rnd(v.y0 + 30, v.y1 - 10);
      if (!"D.".includes(this.m.tile(Math.floor((v.x0 + 50) / 16), Math.floor(y / 16)))) continue;
      this.bichos.push({ nome, tipo: TIPOS[nome], x: v.x0 - 4, y, vx: rnd(28, 40), a: 1, fase: 0, dir: 1, vida: 0 });
      return;
    }
  }

  // ---------- Parte 13: tocas dos grazius no meio da areia ----------
  ehToca(tx, ty) {
    if (!"Dd".includes(this.m.tile(tx, ty)) || hash2(tx, ty, 777) > 0.012) return false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!"Dd".includes(this.m.tile(tx + dx, ty + dy))) return false;
    return true;
  }
  tocasNaVista() {
    const v = this.vista, lista = [];
    for (let ty = Math.floor(v.y0 / 16); ty <= v.y1 / 16; ty++) {
      for (let tx = Math.floor(v.x0 / 16); tx <= v.x1 / 16; tx++) if (this.ehToca(tx, ty)) lista.push({ x: tx * 16 + 8, y: ty * 16 + 10 });
    }
    return lista;
  }
  criarGrazius(nome, tipo) {
    const tocas = this.tocasNaVista().filter((t) => Math.hypot(t.x - this.jx, t.y - this.jy) > 48);
    if (!tocas.length) return;
    const toca = escolher(tocas);
    const r = Math.random(), cor = r < 0.04 ? 4 : r < 0.1 ? 3 : r < 0.42 ? 0 : r < 0.72 ? 1 : 2; // roxo e azul são raros
    this.bichos.push({ nome, tipo, x: toca.x, y: toca.y, dir: Math.random() < 0.5 ? 1 : -1, a: 1, fase: rnd(10), estado: "saindo", timer: TEMPO_TOCA.saindo, vida: 0, cor, toca });
  }
  areiaDaToca(b) {
    const cor = Math.random() < 0.5 ? "#e6c784" : "#c89a58";
    this.particulas.push({ k: "gota", cor, x: b.x - b.dir * rnd(0, 4), y: b.y - 1, vx: -b.dir * rnd(8, 26), vy: -rnd(14, 30), vida: 0, max: rnd(0.3, 0.5) });
  }
  tocaMaisPerto(b) {
    let melhor = null, dm = 110;
    for (const t of this.tocasNaVista()) { const d = Math.hypot(t.x - b.x, t.y - b.y); if (d < dm) { dm = d; melhor = t; } }
    return melhor;
  }

  tileEm(x, y) { return this.m.tile(Math.floor(x / 16), Math.floor(y / 16)); }

  podeFicar(tipo, x, y) {
    if (!tipo.habitat) return true;
    const habitat = tipo.lago && this.noLago(x, y, 2.3) ? "GF." : tipo.habitat; // na beira do lago todos podem ir
    // olha o pé e um pouco para os lados, para o bicho não "entrar" na árvore
    return [[0, 0], [-4, 0], [4, 0], [0, -3]].every(([dx, dy]) => habitat.includes(this.tileEm(x + dx, y + dy)));
  }

  // ---------- Bebedouro das Matas (o lago grande entre as duas florestas) ----------
  get lago() { return this.m.m.bebedouro; }

  noLago(x, y, escala) {
    const b = this.lago;
    return !!b && Math.hypot((x / 16 - b.x - 0.5) / b.rx, (y / 16 - b.y - 0.5) / b.ry) < escala;
  }

  lagoVisivel() {
    const b = this.lago, v = this.vista;
    if (!b || !v) return false;
    const cx = (b.x + 0.5) * 16, cy = (b.y + 0.5) * 16, rx = b.rx * 16 * 1.9, ry = b.ry * 16 * 1.9;
    return cx + rx > v.x0 && cx - rx < v.x1 && cy + ry > v.y0 && cy - ry < v.y1;
  }

  pontoNoLago(escala, ang = rnd(Math.PI * 2)) {
    const b = this.lago;
    return [(b.x + 0.5 + Math.cos(ang) * b.rx * escala) * 16, (b.y + 0.5 + Math.sin(ang) * b.ry * escala) * 16];
  }

  arvoresDoLago() {
    if (!this._arvoresLago) {
      this._arvoresLago = [];
      const b = this.lago, m = this.m;
      for (let y = b.y - b.ry * 2; y <= b.y + b.ry * 2; y++) {
        for (let x = b.x - b.rx * 2; x <= b.x + b.rx * 2; x++) {
          if (m.tile(x, y) === "T" && this.noLago(x * 16 + 8, y * 16 + 8, 1.9)) this._arvoresLago.push([x, y]);
        }
      }
    }
    return this._arvoresLago;
  }

  // Escolhe um lugar no lago: beber na margem ou deitar na sombra de uma árvore da beira
  irAoLago(b) {
    const ir = (x, y, atividade) => {
      if (!this.podeFicar(b.tipo, x, y) || Math.hypot(x - b.x, y - b.y) > 150 || !this.caminhoLivre(b.tipo, b.x, b.y, x, y)) return false;
      Object.assign(b, { estado: "andando", ax: x, ay: y, atividade });
      return true;
    };
    if (Math.random() < 0.6) {
      const base = Math.atan2((b.y / 16 - this.lago.y - 0.5) / this.lago.ry, (b.x / 16 - this.lago.x - 0.5) / this.lago.rx);
      for (let i = 0; i < 8; i++) {
        const ang = base + rnd(-0.7, 0.7);
        for (let e = 0.95; e < 1.5; e += 0.05) {
          const [x, y] = this.pontoNoLago(e, ang);
          if (this.podeFicar(b.tipo, x, y)) { if (ir(x, y, "bebendo")) return true; break; }
        }
      }
      return false;
    }
    const arvores = this.arvoresDoLago();
    for (let i = 0; i < 6 && arvores.length; i++) {
      const [tx, ty] = escolher(arvores);
      if (ir(tx * 16 + 8 + rnd(-4, 4), ty * 16 + 20, "descansando")) return true;
    }
    return false;
  }

  aguaFunda(x, y, margem) {
    const AG = 6, AF = 13; // água rasa ou funda
    return [[0, 0], [-margem, 0], [margem, 0], [0, -margem / 1.5], [0, margem / 1.5]]
      .every(([dx, dy]) => [AG, AF].includes(this.m.soloEm(Math.floor(x + dx), Math.floor(y + dy))) && "~w".includes(this.tileEm(x + dx, y + dy)));
  }

  foraDaVista(x, y, folga = 40) {
    const v = this.vista;
    return x < v.x0 - folga || x > v.x1 + folga || y < v.y0 - folga || y > v.y1 + folga;
  }

  somDe(nome, x, y, forca = 1, extra) { // som posicional: mais alto perto, e do lado certo
    if (!nome || !this.som) return;
    const dx = x - this.jx, dy = y - this.jy;
    const dist = Math.hypot(dx, dy) / 16;
    const vol = clamp(1 - dist / 14, 0, 1) * forca;
    if (vol > 0.03) this.som.tocar(nome, vol, clamp(dx / 160, -0.9, 0.9), extra);
  }

  // ---------- Comportamento ----------
  atualizarBicho(b, dt, t) {
    const tipo = b.tipo;
    b.vida += dt;
    b.fase += dt;
    if (b.a < 1 && !tipo.vulto) b.a = Math.min(1, b.a + dt * 2);

    if (tipo.voa === "bando" || tipo.rola) {
      b.x += b.vx * dt; b.y += (b.vy || 0) * dt;
      return b.vida < 1.5 || !this.foraDaVista(b.x, b.y, 60);
    }
    if (this.foraDaVista(b.x, b.y, 80)) return false;

    if (tipo.pula) return this.peixe(b, dt);
    if (tipo.vulto) return this.vulto(b, dt);
    if (tipo.voa === "borboleta") return this.borboleta(b, dt, t);
    if (tipo.voa === "circula") {
      b.ang += dt * 0.45;
      if (Math.random() < dt * 0.06) this.somDe(tipo.som, b.cx, b.cy);
      return true;
    }
    if (tipo.voa === "morcego") return this.morcego(b, dt);

    if (tipo.toca) { // grazius: sai devagar da toca e, assustado, volta correndo para a toca mais perto
      if (b.estado === "saindo" || b.estado === "entrando") {
        const antes = foraDaToca(b);
        b.timer -= dt;
        if (Math.abs(foraDaToca(b) - antes) > dt * 0.25 && Math.random() < dt * 22) this.areiaDaToca(b); // cavando: a areia voa para trás
        if (b.timer <= 0) {
          if (b.estado === "entrando") return false;
          b.x += b.dir * MEIO_CORPO; b.estado = "parado"; b.timer = rnd(0.5, 2);
        }
        return true;
      }
      if (b.estado === "fugindo" && b.paraToca && Math.hypot(b.ax - b.x, b.ay - b.y) < 2) { // chegou na boca da toca: vira para ela e mergulha
        Object.assign(b, { estado: "entrando", timer: TEMPO_TOCA.entrando, dir: b.lado, x: b.toca.x, y: b.toca.y });
        for (let i = 0; i < 5; i++) this.areiaDaToca(b);
        return true;
      }
      if (b.estado !== "fugindo" && Math.hypot(b.x - this.jx, b.y - this.jy) < tipo.foge * 16) {
        const t2 = this.tocaMaisPerto(b);
        if (t2) { // corre até a beirada, do lado de onde vem
          const lado = b.x < t2.x ? 1 : -1;
          Object.assign(b, { estado: "fugindo", ax: t2.x - lado * MEIO_CORPO, ay: t2.y, paraToca: true, toca: t2, lado }); this.somDe("sibilo", b.x, b.y, 0.7); return true; }
      }
    }
    // Terrestres e patos: parado → anda até um ponto → parado... e fogem do jogador
    const dj = Math.hypot(b.x - this.jx, b.y - this.jy);
    if (tipo.foge && dj < tipo.foge * 16 && b.estado !== "fugindo") {
      b.atividade = null;
      if (tipo.voaAoFugir) { this.voarPassaro(b); return false; }
      const ang0 = Math.atan2(b.y - this.jy, b.x - this.jx);
      for (let i = 0; i < 8; i++) {
        const ang = ang0 + rnd(-0.9, 0.9), d = rnd(40, 70);
        const ax = b.x + Math.cos(ang) * d, ay = b.y + Math.sin(ang) * d;
        if (this.caminhoLivre(tipo, b.x, b.y, ax, ay)) {
          Object.assign(b, { estado: "fugindo", ax, ay });
          if (tipo.som && Math.random() < 0.5) this.somDe(tipo.som, b.x, b.y);
          break;
        }
      }
    }
    if (b.estado === "bebendo" || b.estado === "descansando") {
      b.timer -= dt;
      if (b.estado === "bebendo" && Math.random() < dt * 0.8) { // ondinhas onde o focinho toca a água
        const w = this.spr[b.nome]?.w || b.spr?.w || 8;
        this.particulas.push({ k: "anel", x: b.x + b.dir * (w / 2 + 1), y: b.y + 2, vida: 0, max: 0.9 });
      }
      if (b.timer <= 0) { b.estado = "parado"; b.timer = rnd(0.5, 2); }
      return true;
    }
    if (b.estado === "parado") {
      b.timer -= dt;
      if (b.timer <= 0) {
        const lago = tipo.lago && this.noLago(b.x, b.y, 2.6) && Math.random() < 0.55 && this.irAoLago(b);
        for (let i = 0; i < 6 && !lago; i++) {
          const ax = b.x + rnd(-36, 36), ay = b.y + rnd(-24, 24);
          if (this.caminhoLivre(tipo, b.x, b.y, ax, ay)) { Object.assign(b, { estado: "andando", ax, ay }); break; }
        }
        b.timer = rnd(1, 4);
        if (tipo.som && Math.random() < 0.25) this.somDe(tipo.som, b.x, b.y, 0.8);
        if (tipo.selvagem && Math.random() < 0.12) this.somDe("criatura", b.x, b.y, 0.9, b.spr.tom);
      }
    } else {
      const vel = b.estado === "fugindo" ? tipo.fuga : tipo.vel;
      // o coelho só avança durante o pulo
      const fator = tipo.anda === "salta" ? (Math.sin(b.fase * 9) > -0.2 ? 1.6 : 0) : 1;
      const dx = b.ax - b.x, dy = b.ay - b.y, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) b.dir = dx > 0 ? 1 : -1;
      if (d < 1.5) {
        if (b.atividade) { // chegou no lago
          b.estado = b.atividade;
          b.timer = b.atividade === "bebendo" ? rnd(4, 8) : rnd(8, 16);
          if (b.atividade === "bebendo") b.dir = (this.lago.x + 0.5) * 16 > b.x ? 1 : -1;
          b.atividade = null;
        } else { b.estado = "parado"; b.timer = rnd(1, 4); }
      }
      else {
        const p = Math.min(d, vel * fator * dt);
        b.x += (dx / d) * p; b.y += (dy / d) * p;
      }
    }
    return true;
  }

  voarPassaro(b) {
    const lado = b.x > this.jx ? 1 : -1;
    this.bichos.push({ nome: "passaro", tipo: TIPOS.passaro, x: b.x, y: b.y, vx: lado * rnd(50, 62), vy: rnd(-34, -18), alt: 4, fase: rnd(10), a: 1, dir: lado, vida: 0 });
    this.somDe("passarinho", b.x, b.y, 0.8);
  }

  caminhoLivre(tipo, x0, y0, x1, y1) {
    for (let k = 1; k <= 4; k++) {
      const x = x0 + ((x1 - x0) * k) / 4, y = y0 + ((y1 - y0) * k) / 4;
      if (tipo.agua ? !this.aguaFunda(x, y, 6) : !this.podeFicar(tipo, x, y)) return false;
    }
    return true;
  }

  // ---------- O Vulto dos Picos ----------
  // De vez em quando, numa rocha nevada longe do jogador, aparece a silhueta de uma
  // criatura enorme. Ela anda um pouco pelas rochas, solta um urro distante e some.
  // Se o jogador chegar perto, ela some antes.
  vigiarVulto(dt) {
    if (this.bichos.some((b) => b.tipo.vulto)) return;
    this.relogioVulto -= dt;
    if (this.relogioVulto > 0) return;
    this.relogioVulto = rnd(4, 8); // tenta de novo logo se não achar lugar
    const m = this.m, c = m.cam;
    const tx0 = Math.floor(c.x / 16), ty0 = Math.floor(c.y / 16);
    const lugares = [];
    for (let ty = ty0 + 1; ty < ty0 + 15; ty++) {
      for (let tx = tx0 + 1; tx < tx0 + 19; tx++) {
        if (m.tile(tx, ty) !== "^" || !m.dentro(tx, ty)) continue;
        if (!(m.neveT[ty][tx] || m.soloT[ty][tx] === 3)) continue; // só rocha nevada
        if (m.tile(tx, ty - 1) === "^") continue; // precisa ser o topo (céu aberto em cima)
        const dist = Math.hypot(tx - m.pos.x, ty - m.pos.y);
        if (dist < 5 || ty > m.pos.y + 1) continue; // longe, e de preferência mais ao norte
        lugares.push([tx, ty]);
      }
    }
    if (!lugares.length) return;
    const [tx, ty] = escolher(lugares);
    this.relogioVulto = rnd(45, 90);
    const pico = m.picoDe(tx, ty);
    const b = {
      nome: "vulto", tipo: { vulto: true }, x: pico.x, y: pico.y + 1, ty,
      a: 0, alvoA: 0.82, fase: 0, vida: 0, estado: "surgindo", timer: rnd(9, 14), piscar: rnd(2, 4),
    };
    this.bichos.push(b);
    setTimeout(() => this.somDe("urro", b.x, b.y, 1.6), 900);
  }

  vulto(b, dt) {
    const m = this.m;
    b.timer -= dt;
    b.piscar -= dt;
    if (b.piscar < -0.15) b.piscar = rnd(2, 5);
    const dj = Math.hypot(b.x - this.jx, b.y - this.jy) / 16;
    if (dj < 4 || b.timer <= 0) b.estado = "sumindo";

    if (b.estado === "sumindo") {
      b.a -= dt * (dj < 4 ? 1.5 : 0.4);
      return b.a > 0;
    }
    b.a = Math.min(b.alvoA, b.a + dt * 0.35); // surge devagar, como se saísse da nevasca
    if (b.a >= b.alvoA && b.estado === "surgindo") { b.estado = "parado"; b.espera = rnd(1.5, 3); }

    if (b.estado === "parado") {
      b.espera -= dt;
      if (b.espera <= 0) { // anda até a próxima rocha da fileira, se tiver
        const lado = Math.random() < 0.5 ? 1 : -1;
        const tx = Math.floor(b.x / 16) + lado;
        if (m.tile(tx, b.ty) === "^" && m.tile(tx, b.ty - 1) !== "^") {
          const pico = m.picoDe(tx, b.ty);
          b.estado = "andando"; b.ax = pico.x; b.ay = pico.y + 1; b.y0 = b.y; b.x0 = b.x; b.dir = lado;
        } else b.espera = rnd(1.5, 3);
      }
    } else if (b.estado === "andando") {
      const d = b.ax - b.x;
      if (Math.abs(d) < 0.5) { b.x = b.ax; b.y = b.ay; b.estado = "parado"; b.espera = rnd(2, 4); }
      else {
        b.x += Math.sign(d) * Math.min(Math.abs(d), 5 * dt);
        // desce pelo vale entre os picos e sobe no próximo
        const f = (b.x - b.x0) / (b.ax - b.x0 || 1);
        b.y = b.y0 + (b.ay - b.y0) * f + Math.sin(f * Math.PI) * 5;
      }
    }
    return true;
  }

  desenharVulto(b, t) {
    const ctx = this.m.ctx;
    const andando = b.estado === "andando";
    const spr = andando && Math.floor(b.fase * 2) % 2 ? this.spr.vultoPasso : this.spr.vulto;
    const respira = Math.round(Math.sin(b.fase * 1.3) * 0.5); // sobe e desce de leve
    const x = b.x - spr.w / 2, y = b.y - spr.h + respira;
    ctx.globalAlpha = b.a;
    this.blit(spr.d, x, y, spr.w, spr.h);
    // névoa da nevasca passando na frente dele (parece longe e meio encoberto)
    ctx.fillStyle = "#e6eff8";
    for (let i = 0; i < 3; i++) {
      const yy = y + 6 + i * 7 + Math.round(Math.sin(t * 0.7 + i) * 1.5);
      const xx = x - 4 + ((t * (5 + i * 2) + i * 9) % (spr.w + 8));
      ctx.globalAlpha = b.a * 0.22;
      this.m.px(xx, yy, 8, 1);
      this.m.px(xx + 2, yy + 1, 5, 1);
    }
    // olhos brilhando (piscam de vez em quando)
    if (b.piscar > 0) {
      const olhar = andando ? b.dir : 0;
      ctx.globalAlpha = b.a * (0.75 + Math.sin(t * 3) * 0.25);
      ctx.fillStyle = "rgba(140,230,255,.3)";
      this.m.px(x + 6 + olhar, y + 4, 6, 3);
      ctx.fillStyle = "#b8f2ff";
      this.m.px(x + 7 + olhar, y + 5); this.m.px(x + 10 + olhar, y + 5);
    }
    ctx.globalAlpha = 1;
  }

  peixe(b, dt) {
    if (b.estado === "parado") {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.estado = "pulando"; b.fase = 0;
        this.respingo(b.x, b.y);
        this.somDe("splash", b.x, b.y, 0.7);
      }
      return true;
    }
    b.p = b.fase / 0.75;
    if (b.p >= 1) {
      this.respingo(b.x0 + b.dir * 14, b.y);
      this.somDe("splash", b.x, b.y);
      return false;
    }
    b.x = b.x0 + b.dir * 14 * b.p;
    return true;
  }

  borboleta(b, dt, t) {
    const dj = Math.hypot(b.hx - this.jx, b.hy - this.jy);
    if (dj < 26) { // se afasta do jogador
      b.hx += ((b.hx - this.jx) / dj) * 30 * dt;
      b.hy += ((b.hy - this.jy) / dj) * 30 * dt;
    }
    b.hx += Math.sin(t * 0.3 + b.fx * 10) * 4 * dt;
    b.hy += Math.cos(t * 0.27 + b.fy * 10) * 3 * dt;
    const nx = b.hx + Math.sin(b.fase * b.fx * 2) * 10;
    b.dir = nx >= b.x ? 1 : -1;
    b.x = nx;
    b.y = b.hy + Math.sin(b.fase * b.fy * 2.3) * 6;
    return true;
  }

  morcego(b, dt) {
    b.timer -= dt;
    if (b.timer <= 0) {
      b.timer = rnd(0.25, 0.6);
      b.vx = (b.hx + rnd(-40, 40) - b.x) * 1.6;
      b.vy = (b.hy + rnd(-28, 28) - b.y) * 1.6;
      if (Math.random() < 0.06) this.somDe("morcego", b.x, b.y);
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.dir = b.vx >= 0 ? 1 : -1;
    return true;
  }

  // ---------- Criaturas selvagens ----------
  // As mesmas criaturas das batalhas, andando pelos terrenos onde elas aparecem
  // (tabela "encontros" do mapa). São só para ver: as batalhas continuam iguais.
  vigiarSelvagens(dt) {
    this.relogioSelvagens -= dt;
    if (this.relogioSelvagens > 0) return;
    this.relogioSelvagens = 0.5;
    if (this.bichos.filter((b) => b.tipo.selvagem).length >= 6) return;
    const m = this.m, v = this.vista;
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const x = rnd(v.x0 + 24, v.x1 - 24), y = rnd(v.y0 + 24, v.y1 - 24);
      const ch = this.tileEm(x, y);
      const enc = m.m.encontros?.[m.m.terrenos[ch]?.nome];
      if (!enc || Math.hypot(x - this.jx, y - this.jy) < 48) continue;
      // não fogem do jogador: encostar nelas é o que começa a batalha
      const tipo = { selvagem: true, habitat: ch, vel: 11, anda: "pula", lago: true };
      if (!this.podeFicar(tipo, x, y)) continue;
      const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
      const lista = enc.criaturas.filter((c) => this.criaturas[c.especie] && (!c.perto_agua || this.pertoDaAgua(tx, ty)));
      // Beta 3.0: o Escorpião do Deserto só sai da toca enquanto a missão dele está ativa
      const esc = this.escorpiao;
      if (esc && esc.terrenos.includes(m.m.terrenos[ch]?.nome)) lista.push({ especie: esc.especie, peso: esc.peso });
      if (!lista.length) return;
      let r = rnd(lista.reduce((a, c) => a + c.peso, 0));
      const escolha = lista.find((c) => (r -= c.peso) < 0) || lista[0];
      this.bichos.push({
        nome: "selvagem", especie: escolha.especie, tipo, spr: this.spriteCriatura(escolha.especie),
        x, y, dir: Math.random() < 0.5 ? 1 : -1, a: 0, fase: rnd(10), estado: "parado", timer: rnd(0.5, 3), vida: 0,
      });
      return;
    }
  }

  // Beta 3.0 (câmera): o que dá para fotografar agora na tela.
  // ref = o próprio bicho/lugar (para a mesma foto não contar duas vezes).
  // (a primeira pessoa passa o próprio "naTela": só o que está na frente, perto e sem nada tampando)
  alvosNaTela(visivel = null) {
    const c = this.m.cam, lista = [];
    const naTela = visivel || ((x, y) => x >= c.x && x <= c.x + c.w && y >= c.y + 8 && y <= c.y + c.h);
    for (const b of this.bichos) {
      if (b.a < 0.3 || !naTela(b.x, b.y)) continue;
      const alvo = b.tipo.selvagem ? b.especie : b.nome;
      if (alvo) lista.push({ alvo, ref: b });
    }
    const e = this.m.especiais;
    if (e) {
      for (const p of e.pedrasEsquilo) if (p.st?.presente && p.st.a > 0.5 && naTela(p.x, p.y)) lista.push({ alvo: "esquilo", ref: p });
      for (const p of e.tocas) if (p.st?.fora && naTela(p.x, p.y)) lista.push({ alvo: "esquilo", ref: p });
      for (const p of e.pedrasCobra) if (p.st && (p.st.estado === "fora" || p.st.estado === "saindo") && p.st.a > 0.5 && naTela(p.x, p.y)) lista.push({ alvo: "cobra", ref: p });
      for (const p of e.ninhos) {
        const s = p.st;
        if (!s || s.estado === "dentro") continue;
        const x = s.estado === "ninho" ? p.x : s.x, y = s.estado === "ninho" ? p.y : s.y;
        if (naTela(x, y)) lista.push({ alvo: "picapau", ref: p });
      }
    }
    // Beta 3.0 Parte 2: os seres das terras novas, os papagaios e os dragões também saem na foto
    const sob = this.sob, DRAGAO = { 4: "dragao_areia", 5: "dragao_areia", 6: "dragao_gelo", 7: "dragao_jade", 8: "dragao_trovao", 9: "dragao_infernal" };
    if (sob) {
      const noAr = (b) => naTela(b.x, visivel ? b.y : b.y - (b.alt || 0)); // na visão de cima ele aparece mais no alto
      for (const s of sob.seres) if (s.a > 0.3 && naTela(s.x, s.y)) lista.push({ alvo: s.demonio ? "demonio" : s.nome, ref: s });
      for (const b of sob.aves) if (noAr(b)) lista.push({ alvo: "papagaio", ref: b });
      for (const d of sob.dragoes) if (noAr(d)) lista.push({ alvo: DRAGAO[d.nivel] || "dragao_espiritual", ref: d });
    }
    return lista;
  }

  pertoDaAgua(tx, ty) { // a até 3 tiles de lago ou rio (o Gotalim só aparece no campo assim)
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if ("~w".includes(this.m.tile(tx + dx, ty + dy))) return true;
    return false;
  }

  // Quando o jogador encosta numa criatura selvagem (ou ela nele), avisa o jogo para começar
  // a batalha. Se o jogo aceitar, a criatura sai do mapa (ela agora está na batalha).
  vigiarEncostos() {
    if (!this.aoEncostar) return;
    for (const b of this.bichos) {
      if (!b.tipo.selvagem || b.a < 0.6) continue;
      if (Math.hypot(b.x - this.jx, b.y - this.jy) > 10) continue;
      if (this.aoEncostar(b)) this.bichos = this.bichos.filter((o) => o !== b);
      return;
    }
  }

  // Versão do mapa (22 px de arte) do mesmo desenho da batalha, nos 2 quadros da animação e nos 2 lados
  spriteCriatura(especie) {
    if (this.sprCriaturas.has(especie)) return this.sprCriaturas.get(especie);
    const info = this.criaturas[especie], S = TAM_CRIATURA; // 3 pontos por pixel de arte, como as árvores e as casas
    const espelhar = (c) => {
      const e = document.createElement("canvas");
      e.width = e.height = S;
      const g = e.getContext("2d");
      g.translate(S, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
      return e;
    };
    const q0 = spriteCriatura(especie, info, S, 0), q1 = spriteCriatura(especie, info, S, 1);
    let tom = 0;
    for (const ch of especie) tom = (tom * 31 + ch.charCodeAt(0)) % 1000;
    // o desenho olha para a esquerda: "d" (indo para a direita) é o espelhado
    const spr = { d: espelhar(q0), e: q0, d1: espelhar(q1), e1: q1, w: S / 3, h: S / 3, tom: 320 + tom * 0.6 - (info.estagio || 1) * 60 };
    this.sprCriaturas.set(especie, spr);
    return spr;
  }

  desenharSelvagem(b) {
    const ctx = this.m.ctx, spr = b.spr;
    ctx.globalAlpha = b.a;
    const movendo = b.estado === "andando" || b.estado === "fugindo";
    if (b.estado === "descansando") { // deitada na sombra
      const x = Math.round(b.x - spr.w / 2), y = Math.round(b.y - spr.h + 3);
      this.blitParcial(b.dir > 0 ? spr.d : spr.e, x, y, spr.w, spr.h - 2);
      ctx.globalAlpha = 1;
      return;
    }
    // pulinhos quando anda; parada, só "respira"; bebendo, abaixa a cabeça
    let dy = movendo ? -Math.round(Math.abs(Math.sin(b.fase * 8)) * 2) : (Math.sin(b.fase * 2.5) > 0.6 ? -1 : 0);
    if (b.estado === "bebendo") dy = Math.floor(b.fase * 2) % 2;
    this.sombraChao(b.x, b.y, Math.ceil(spr.w * 0.35));
    const x = Math.round(b.x - spr.w / 2), y = Math.round(b.y - spr.h + 1 + dy);
    const q = Math.floor(b.fase * 2.6) % 2; // chamas, faíscas e folhas mexendo
    this.blit(b.dir > 0 ? (q ? spr.d1 : spr.d) : (q ? spr.e1 : spr.e), x, y, spr.w, spr.h);
    // na grama alta, o mato cobre os pés
    const ch = this.tileEm(b.x, b.y - 1);
    const cores = ch === "G" ? ["#4d9c41", "#8fd46a"] : ch === "F" ? ["#2b5a30", "#4f8c44"] : null;
    if (cores && dy === 0) {
      for (let i = 0; i < spr.w; i += 2) {
        const alt = 1 + ((i >> 1) % 2);
        ctx.fillStyle = cores[0]; this.m.px(x + i, b.y + 1 - alt, 1, alt);
        ctx.fillStyle = cores[1]; this.m.px(x + i, b.y + 1 - alt, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  respingo(x, y) {
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * (i / 5);
      this.particulas.push({ k: "gota", x, y: y - 1, vx: Math.cos(ang) * rnd(10, 18), vy: Math.sin(ang) * rnd(14, 24) - 4, vida: 0, max: 0.5 });
    }
    this.particulas.push({ k: "anel", x, y, vida: 0, max: 0.9 });
  }

  // ---------- Partículas do clima ----------
  atualizarParticulas(dt, t) {
    const p = this.pesos, v = this.vista;
    const alvo = {
      neve: 110 * p.gelo,
      cinza: 46 * p.vulcao,
      folha: 9 * p.floresta,
      vagalume: 16 * p.floresta,
      poeira: 24 * p.deserto,
      areia: 260 * this.tormenta.k,
      semente: 7 * p.campo,
    };
    for (const k in alvo) alvo[k] *= qual().part;
    const conta = {};
    for (const q of this.particulas) conta[q.k] = (conta[q.k] || 0) + 1;
    for (const [k, n] of Object.entries(alvo)) {
      for (let i = conta[k] || 0; i < Math.floor(n); i++) this.particulas.push(this.novaParticula(k, v));
    }
    this.particulas = this.particulas.filter((q) => {
      q.vida += dt;
      switch (q.k) {
        case "neve": q.x += (4 + Math.sin(t * 1.3 + q.s * 6) * 7) * dt; q.y += q.vy * dt; break;
        case "cinza": q.x += Math.sin(t * 0.9 + q.s * 6) * 5 * dt; q.y += q.vy * dt; break;
        case "folha": q.x += (Math.sin(t * 2 + q.s * 6) * 14 + 4) * dt; q.y += 9 * dt; break;
        case "vagalume": q.x += Math.sin(t * 0.8 + q.s * 9) * 6 * dt; q.y += Math.cos(t * 0.7 + q.s * 5) * 5 * dt; break;
        case "poeira": q.x += q.vx * dt; q.y += Math.sin(t * 3 + q.s * 6) * 3 * dt; break;
        case "areia": q.x += q.vx * dt; q.y += (q.vy + Math.sin(t * 5 + q.s * 9) * 14) * dt; break;
        case "semente": q.x += (7 + Math.sin(t + q.s * 6) * 3) * dt; q.y += Math.sin(t * 0.8 + q.s * 9) * 4 * dt; break;
        case "gota": q.x += q.vx * dt; q.vy += 90 * dt; q.y += q.vy * dt; break;
        case "vapor": q.x += (q.vx + Math.sin(t * 1.5 + q.s * 6) * 3) * dt; q.y += q.vy * dt; q.vy *= 1 - dt * 0.5; q.r += dt * 1.5; break;
      }
      return q.vida < q.max && !(q.x < v.x0 - 20 || q.x > v.x1 + 20 || q.y < v.y0 - 20 || q.y > v.y1 + 20);
    });
  }

  novaParticula(k, v) {
    const q = { k, x: rnd(v.x0, v.x1), y: rnd(v.y0, v.y1), vida: 0, s: Math.random() };
    switch (k) {
      case "neve": Object.assign(q, { vy: rnd(10, 20), max: rnd(3, 6), grande: Math.random() < 0.2 }); break;
      case "cinza": Object.assign(q, { brasa: Math.random() < 0.15, max: rnd(3, 6) }); q.vy = q.brasa ? -rnd(8, 14) : rnd(4, 9); break;
      case "folha": Object.assign(q, { cor: escolher(["#d08a2a", "#e0a838", "#b8562a", "#8ec04a"]), max: rnd(4, 7) }); break;
      case "vagalume": q.max = rnd(4, 8); break;
      case "poeira": Object.assign(q, { vx: rnd(60, 90), len: Math.floor(rnd(3, 8)), max: rnd(0.8, 1.6) }); break;
      case "areia": Object.assign(q, { vx: rnd(170, 260), vy: rnd(-8, 12), len: Math.floor(rnd(4, 12)), max: rnd(0.5, 1.2), cor: escolher(["228,190,120", "200,156,90", "246,220,160"]) }); break;
      case "semente": q.max = rnd(5, 9); break;
    }
    return q;
  }

  // ---------- Desenho ----------
  // Sombras dos bichos voando (no chão, embaixo de tudo)
  desenharSombras() {
    const ctx = this.m.ctx;
    ctx.globalAlpha = 0.18;
    for (const b of this.bichos) {
      const spr = this.sprVoo(b);
      if (!spr || !spr.sombra) continue;
      const { x, y } = this.posVoo(b);
      this.blit(spr.sombra, x - spr.w / 2, y - spr.h / 2 + (b.alt || 0) * 0.15, spr.w, spr.h, true);
    }
    ctx.globalAlpha = 1;
  }

  // Bichos que andam/nadam, na fileira (tile) onde estão os pés deles
  desenharLinha(linha, t) {
    const ctx = this.m.ctx;
    this.desenharFixos(linha, t);
    this.moradores?.desenharLinha(linha, t);
    for (const b of this.bichos) {
      if (b.tipo.voa || b.tipo.pula || Math.floor((b.y - 1) / 16) !== linha) continue;
      this.desenharBicho(b, t);
    }
    ctx.globalAlpha = 1;
    this.sob.desenharLinha(linha, t);
  }

  // Céu: peixes pulando, bichos voando, partículas e sombras das nuvens
  desenharAr(t) {
    const ctx = this.m.ctx, m = this.m;
    for (const b of this.bichos) this.desenharVoador(b);

    for (const q of this.particulas) {
      const vida = q.vida / q.max, a = Math.min(1, q.vida * 3, (1 - vida) * 3);
      switch (q.k) {
        case "neve": { // floco branco com sombrinha azulada, para aparecer até em cima da neve
          const t2 = q.grande ? 2 : 1;
          ctx.fillStyle = `rgba(110,140,175,${(a * 0.55).toFixed(2)})`;
          m.px(q.x + 1, q.y + 1, t2, t2);
          ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
          m.px(q.x, q.y, t2, t2);
          break;
        }
        case "cinza":
          ctx.fillStyle = q.brasa ? `rgba(255,150,50,${a.toFixed(2)})` : `rgba(120,108,104,${(a * 0.8).toFixed(2)})`;
          m.px(q.x, q.y);
          break;
        case "folha": { // folha girando: alterna deitada e de lado
          ctx.globalAlpha = a;
          ctx.fillStyle = "rgba(0,0,0,.25)"; m.px(q.x + 1, q.y + 4, 2, 1);
          ctx.fillStyle = q.cor;
          if (Math.sin(t * 4 + q.s * 9) > 0) { m.px(q.x, q.y, 2, 1); m.px(q.x + 1, q.y + 1, 2, 1); }
          else { m.px(q.x, q.y, 1, 2); m.px(q.x + 1, q.y + 1, 1, 1); }
          ctx.globalAlpha = 1;
          break;
        }
        case "vagalume": {
          const brilho = (0.3 + 0.7 * Math.max(0, Math.sin(t * 2.2 + q.s * 20))) * a;
          ctx.fillStyle = `rgba(200,255,90,${(brilho * 0.16).toFixed(2)})`;
          m.px(q.x - 2, q.y - 1, 5, 3); m.px(q.x - 1, q.y - 2, 3, 5);
          ctx.fillStyle = `rgba(220,255,120,${(brilho * 0.6).toFixed(2)})`;
          m.px(q.x - 1, q.y, 3, 1); m.px(q.x, q.y - 1, 1, 3);
          ctx.fillStyle = `rgba(250,255,200,${brilho.toFixed(2)})`;
          m.px(q.x, q.y);
          break;
        }
        case "poeira":
          ctx.fillStyle = `rgba(244,222,160,${(a * 0.45).toFixed(2)})`;
          m.px(q.x, q.y, q.len, 1);
          break;
        case "areia":
          ctx.fillStyle = `rgba(${q.cor},${(a * 0.75).toFixed(2)})`;
          m.px(q.x, q.y, q.len, 1);
          break;
        case "semente":
          ctx.fillStyle = `rgba(255,255,250,${(a * 0.85).toFixed(2)})`;
          m.px(q.x, q.y);
          break;
        case "gota":
          ctx.fillStyle = q.cor || "rgba(220,240,255,.9)";
          m.px(q.x, q.y);
          break;
        case "vapor": { // fumaça clara saindo das fumarolas
          const r = Math.round(q.r);
          ctx.fillStyle = `rgba(225,218,212,${(a * 0.3 * (1 - vida * 0.5)).toFixed(2)})`;
          m.px(q.x - r, q.y - r + 1, r * 2 + 1, r * 2 - 1);
          m.px(q.x - r + 1, q.y - r, r * 2 - 1, r * 2 + 1);
          break;
        }
        case "anel": { // ondinha que se abre na água
          const r = 2 + vida * 7;
          ctx.fillStyle = `rgba(214,236,255,${((1 - vida) * 0.8).toFixed(2)})`;
          m.px(q.x - r, q.y, 2, 1); m.px(q.x + r - 1, q.y, 2, 1);
          m.px(q.x - r / 2, q.y - 1, Math.max(1, r), 1); m.px(q.x - r / 2, q.y + 1, Math.max(1, r), 1);
          break;
        }
      }
    }

    this.desenharRedemoinhos(t);
    if (aj.nevoa) {
      this.desenharNevoa(t);
      for (const cfg of NEVOAS) this.desenharNevoaZona(cfg, t);
    }
    this.sob.desenharAr(t);
    this.desenharOlhos(t);
    this.desenharPicapauVoando(t);

    // sombras das nuvens passando
    ctx.globalAlpha = 0.09;
    const c = m.cam;
    if (qual().nuvens) for (const n of this.nuvens) {
      const img = this.spr.nuvens[n.spr];
      if (n.x + img.width < c.x || n.x > c.x + c.w || n.y + img.height < c.y || n.y > c.y + c.h) continue;
      this.blit(img, n.x, n.y, img.width, img.height);
    }
    ctx.globalAlpha = 1;
  }

  // Tom de cor do lugar (por cima de tudo, na tela)
  desenharTom() {
    const ctx = this.m.ctx;
    const k = this.tormenta.k;
    if (k > 0.01) { // a areia no ar esconde o horizonte: véu amarelado com faixas passando
      const t = performance.now() / 1000;
      ctx.fillStyle = `rgba(206,160,92,${(0.5 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, this.m.w, this.m.h);
      for (let i = 0; i < 5; i++) {
        const y = ((i * 0.23 + t * 0.05 * (1 + i * 0.3)) % 1.2 - 0.1) * this.m.h;
        const hh = this.m.h * (0.08 + 0.04 * Math.sin(t * 0.7 + i));
        ctx.fillStyle = `rgba(232,196,128,${(0.22 * k).toFixed(3)})`;
        ctx.fillRect(0, y + Math.sin(t * 1.3 + i * 2) * 20, this.m.w, hh);
      }
      // rajadas de areia riscando a tela (por cima do véu, para aparecer bem)
      const n = Math.floor(140 * k), W = this.m.w, H = this.m.h;
      for (let i = 0; i < n; i++) {
        const vel = 500 + hash2(i, 1, 501) * 700, len = 18 + hash2(i, 2, 501) * 54;
        const x = ((t * vel + hash2(i, 3, 501) * (W + 200)) % (W + 200)) - 100;
        const y = hash2(i, 4, 501) * H + Math.sin(t * 2 + i) * 12;
        const claro = i % 3 !== 0;
        ctx.fillStyle = claro ? `rgba(255,238,196,${(0.55 * k).toFixed(3)})` : `rgba(150,108,56,${(0.45 * k).toFixed(3)})`;
        ctx.fillRect(Math.round(x / 3) * 3, Math.round(y / 3) * 3, Math.round(len / 3) * 3, 3);
      }
    }
    for (const [nome, [r, g, b, a]] of Object.entries(TONS)) {
      const k = this.pesos[nome] * a;
      if (k < 0.005) continue;
      ctx.fillStyle = `rgba(${r},${g},${b},${k.toFixed(3)})`;
      ctx.fillRect(0, 0, this.m.w, this.m.h);
    }
  }

  // ---------- Bichos de lugar fixo ----------
  // Esquilo em cima das pedras perto da Floresta Sombria, cobra do lado das pedras perto de
  // árvores, pica-pau no ninho das árvores velhas do campo, esquilo espiando da toca nas
  // árvores velhas da Sombria e o vapor das fumarolas do vulcão.
  atualizarFixos(dt) {
    const e = this.m.especiais;
    if (!e) return;
    const v = this.vista;
    const naVista = (p) => p.x > v.x0 && p.x < v.x1 && p.y > v.y0 && p.y < v.y1;
    const dj = (p) => Math.hypot(p.x - this.jx, p.y - this.jy) / 16;

    for (const p of e.pedrasEsquilo) {
      if (!naVista(p)) { p.st = null; continue; }
      const s = (p.st ??= { presente: dj(p) > 6 && Math.random() < 0.75, a: 1, dir: 1, timer: rnd(1, 3), volta: rnd(5, 15) });
      if (s.presente) {
        s.timer -= dt;
        if (s.timer <= 0) { // olha para um lado, depois para o outro
          s.dir = -s.dir; s.timer = rnd(0.8, 2.5);
          if (Math.random() < 0.2) this.somDe("esquilo", p.x, p.y, 0.7);
        }
        if (dj(p) < 3) { s.presente = false; s.volta = rnd(15, 30); this.soltarEsquilo(p); }
      } else {
        s.volta -= dt;
        if (s.volta <= 0 && dj(p) > 7) { s.presente = true; s.a = 0; }
      }
      s.a = Math.min(1, s.a + dt * 1.5);
    }

    for (const p of e.pedrasCobra) {
      if (!naVista(p)) { p.st = null; continue; }
      const longe = dj(p) > 4;
      const s = (p.st ??= { estado: longe ? "fora" : "escondida", a: longe ? 1 : 0, lingua: rnd(1, 3), t: 0 });
      s.t += dt;
      const perto = dj(p) < 3.2;
      if (s.estado === "fora") {
        s.lingua -= dt;
        if (s.lingua < -0.35) s.lingua = rnd(1.5, 4);
        if (perto) { s.estado = "escondendo"; this.somDe("sibilo", p.x, p.y, 0.9); }
      } else if (s.estado === "escondendo") {
        s.a -= dt * 2;
        if (s.a <= 0) { s.a = 0; s.estado = "escondida"; s.t = 0; }
      } else if (s.estado === "escondida") {
        if (dj(p) > 5 && s.t > 4) s.estado = "saindo";
      } else if (s.estado === "saindo") {
        s.a += dt * 0.8;
        if (s.a >= 1) { s.a = 1; s.estado = "fora"; }
        if (perto) s.estado = "escondendo";
      }
    }

    for (const p of e.ninhos) {
      if (!naVista(p)) { p.st = null; continue; }
      const s = (p.st ??= { estado: Math.random() < 0.65 && dj(p) > 4 ? "ninho" : "dentro", timer: rnd(1, 5), bica: 0 });
      s.timer -= dt;
      s.bica -= dt;
      if (s.estado === "ninho") {
        if (s.timer <= 0) { s.timer = rnd(4, 9); s.bica = 1.1; this.somDe("picapau", p.x, p.y); }
        if (dj(p) < 3) {
          if (Math.random() < 0.5) { s.estado = "dentro"; s.timer = rnd(6, 12); } // se esconde na toca
          else { // ou sai voando
            Object.assign(s, { estado: "voando", vx: (Math.random() < 0.5 ? -1 : 1) * 48, x: p.x + 2, y: p.y, timer: rnd(10, 18) });
            this.somDe("passarinho", p.x, p.y, 0.6);
          }
        }
      } else if (s.estado === "dentro") {
        if (s.timer <= 0 && dj(p) > 4) { s.estado = "ninho"; s.timer = rnd(1, 3); }
      } else if (s.estado === "voando") {
        s.x += s.vx * dt; s.y -= 16 * dt;
        if (s.timer <= 0 && dj(p) > 4) Object.assign(s, { estado: "voltando", x: p.x - Math.sign(s.vx) * 130, y: p.y - 60 });
      } else if (s.estado === "voltando") { // volta voando e pousa no ninho
        const dx = p.x + 2 - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
        if (d < 2) { s.estado = "ninho"; s.timer = rnd(2, 5); }
        else { s.x += (dx / d) * 52 * dt; s.y += (dy / d) * 52 * dt; s.vx = dx; }
        if (dj(p) < 3) Object.assign(s, { estado: "voando", vx: -Math.sign(s.vx || 1) * 48, timer: rnd(10, 18) });
      }
    }

    for (const p of e.tocas) {
      if (!naVista(p)) { p.st = null; continue; }
      const s = (p.st ??= { fora: false, timer: rnd(2, 8), dir: 1 });
      s.timer -= dt;
      if (s.fora && (dj(p) < 4 || s.timer <= 0)) { s.fora = false; s.timer = rnd(4, 12); }
      else if (!s.fora && s.timer <= 0 && dj(p) > 4) {
        Object.assign(s, { fora: true, timer: rnd(2, 5), dir: Math.random() < 0.5 ? 1 : -1 });
        if (Math.random() < 0.4) this.somDe("esquilo", p.x, p.y, 0.6);
      }
    }

    for (const p of e.fumarolas) {
      if (!naVista(p)) continue;
      p.relogio = (p.relogio ?? rnd(0.5)) - dt;
      if (p.relogio <= 0) {
        p.relogio = rnd(0.15, 0.4);
        this.particulas.push({ k: "vapor", x: p.x + rnd(-1.5, 1.5), y: p.y - 1, vx: rnd(-2, 2), vy: -rnd(8, 14), vida: 0, max: rnd(1.6, 2.6), s: Math.random(), r: rnd(1, 2) });
      }
      p.jato = (p.jato ?? rnd(4, 12)) - dt;
      if (p.jato <= 0) { // de vez em quando, um jato mais forte
        p.jato = rnd(8, 18);
        for (let i = 0; i < 10; i++) {
          this.particulas.push({ k: "vapor", x: p.x + rnd(-2, 2), y: p.y - 1, vx: rnd(-4, 4), vy: -rnd(18, 32), vida: 0, max: rnd(1.4, 2.4), s: Math.random(), r: rnd(1.5, 3) });
        }
        this.somDe("vapor", p.x, p.y, 0.9);
      }
    }
  }

  soltarEsquilo(p) { // o esquilo pula da pedra e corre para longe do jogador
    const lado = p.x > this.jx ? 1 : -1;
    const tipo = { ...TIPOS.esquilo, habitat: "GF." };
    this.bichos.push({
      nome: "esquilo", tipo, x: p.x, y: p.y + 12, dir: lado, a: 1, fase: 0, vida: 0,
      estado: "fugindo", ax: p.x + lado * 60, ay: p.y + 12 + rnd(-12, 12), timer: 1,
    });
    this.somDe("esquilo", p.x, p.y);
  }

  // um bicho do chão (a primeira pessoa também usa, um de cada vez)
  desenharBicho(b, t) {
    const ctx = this.m.ctx, tipo = b.tipo;
    if (tipo.vulto) { this.desenharVulto(b, t); return; }
    ctx.globalAlpha = b.a;
    let spr = this.spr[b.nome], dy = 0, dx = 0;
    if (tipo.selvagem) { this.desenharSelvagem(b); return; }
    if (tipo.rola) {
      spr = this.spr.rolo;
      dy = -Math.abs(Math.sin(b.fase * 5)) * 5;
      this.sombraChao(b.x, b.y, 6);
      const lado = Math.floor(b.fase * 7) % 2 ? "e" : "d";
      this.blit(spr[lado], b.x - spr.w / 2, b.y - spr.h + dy, spr.w, spr.h);
      return;
    }
    const novo = this.spr3d(b.nome, this.pose3d(b), b.cor || 0);
    if (novo && tipo.agua) spr = novo;
    if (tipo.agua) { // pato: balança na água e deixa um rastro
      dy = Math.round(Math.sin(b.fase * 2.2));
      ctx.fillStyle = "rgba(214,236,255,.55)";
      if (b.estado !== "parado") {
        this.m.px(b.x - b.dir * 7, b.y + 1, 2, 1);
        this.m.px(b.x - b.dir * 10, b.y + 2, 2, 1);
      }
      this.m.px(b.x - 5, b.y + 1, 10, 1);
      const lado = b.dir > 0 ? "d" : "e";
      this.blitParcial(spr[lado], b.x - spr.w / 2, b.y - spr.h + 2 + dy, spr.w, spr.h - 1);
      return;
    }
    const movendo = b.estado === "andando" || b.estado === "fugindo";
    if (tipo.anda === "salta" && movendo) dy = -Math.max(0, Math.sin(b.fase * 9)) * 4;
    if (tipo.anda === "corre" && movendo && !novo) dy = -(Math.floor(b.fase * 14) % 2);
    if (tipo.anda === "ginga") dx = movendo ? (Math.floor(b.fase * 4) % 2 ? 1 : -1) : 0;
    if (b.nome === "lagarto" && movendo && Math.floor(b.fase * 12) % 2) spr = this.spr.lagarto2;
    if (novo) spr = novo; // Parte 12: o animal redesenhado (a pose já mexe as pernas)
    if (b.nome === "grazius") {
      if (!novo) spr = this.spr.grazius[b.cor][movendo && Math.floor(b.fase * 10) % 2 ? 1 : 0];
      if (b.estado === "saindo" || b.estado === "entrando") { // uma parte do corpo ainda dentro do buraco
        this.desenharNaToca(b, spr);
        return;
      }
    }
    if (tipo.anda === "trota" && movendo && !novo) dy = -(Math.floor(b.fase * 8) % 2);
    if (tipo.anda === "pula" && movendo) dy = -Math.round(Math.max(0, Math.sin(b.fase * 12)) * 2);
    if (b.estado === "bebendo" && !novo) {
      if (this.spr[b.nome + "Bebe"]) spr = this.spr[b.nome + "Bebe"];
      else dy = Math.floor(b.fase * 2) % 2; // abaixa a cabeça
    }
    if (b.estado === "descansando" && !novo) { // deitado na sombra: só a parte de cima aparece acima do mato
      const corte = Math.min(4, Math.floor(spr.h / 3));
      this.blitParcial(spr[b.dir > 0 ? "d" : "e"], b.x - spr.w / 2, b.y - spr.h + corte, spr.w, spr.h - corte);
      return;
    }
    this.sombraChao(b.x, b.y, Math.ceil(spr.w * 0.35));
    const lado = b.dir > 0 ? "d" : "e";
    this.blit(spr[lado], b.x - spr.w / 2 + dx, b.y - spr.h + dy, spr.w, spr.h);
  }

  // ---------- Parte 12: animais redesenhados ----------
  // qual pose do modelo novo mostrar agora: p (parado), a0..a3 (andando), b (bebendo), d (deitado)
  pose3d(b) {
    if (b.estado === "bebendo") return "b";
    if (b.estado === "descansando") return "d";
    if (b.estado === "entrando" || b.estado === "saindo") return "a" + (Math.floor(foraDaToca(b) * 12) % 4); // as patas só mexem enquanto o corpo desliza
    const mov = b.estado === "andando" || b.estado === "fugindo";
    if (!mov) return "p";
    const anda = b.tipo.anda;
    const f = anda === "salta" ? ((b.fase * 9) / (Math.PI * 2)) % 1 : (b.fase * ({ trota: 1.6, corre: 3, pula: 2, ginga: 1.2 }[anda] || 2)) % 1;
    return "a" + (Math.floor(f * 4) % 4);
  }
  // o desenho novo (ou null, enquanto não está pronto: aí fica o antigo)
  spr3d(nome, pose = "p", v = 0) {
    if (!TEM_3D.has(nome)) return null;
    return this.b3d.topo(nome, pose, v, nome === "grazius" ? this.spr.grazius[v]?.[0] : this.spr[nome]);
  }
  // para onde o bicho está virado (radianos; 0 = leste), para a primeira pessoa
  giro3d(b, x = b.x, y = b.y) {
    const anda = b.estado === "andando" || b.estado === "fugindo";
    if (anda && b.ax != null && Math.abs(b.ax - b.x) + Math.abs(b.ay - b.y) > 1) b.giro = Math.atan2(b.ay - b.y, b.ax - b.x);
    else if (!anda && b.ultX != null && Math.hypot(x - b.ultX, y - b.ultY) > 0.05) b.giro = Math.atan2(y - b.ultY, x - b.ultX); // voando: pra onde se mexeu
    b.ultX = x; b.ultY = y;
    if (b.giro == null) b.giro = b.dir > 0 ? 0 : Math.PI;
    return b.giro;
  }

  // peixe saltando ou bicho voando (devolve false se não é um deles)
  desenharVoador(b) {
    const ctx = this.m.ctx;
    if (b.tipo.pula && b.estado === "pulando") {
      const spr = this.spr.peixe, alt = Math.sin(b.p * Math.PI) * 11;
      this.blit(b.dir > 0 ? spr.d : spr.e, b.x - 3, b.y - 2 - alt, spr.w, spr.h);
      return true;
    }
    const spr = this.sprVoo(b);
    if (!spr) return false;
    const { x, y } = this.posVoo(b);
    ctx.globalAlpha = b.a;
    const img = b.nome === "borboleta" ? spr[b.dir > 0 ? "d" : "e"] : spr.d;
    this.blit(img, x - spr.w / 2, y - spr.h / 2 - (b.alt || 0), spr.w, spr.h);
    ctx.globalAlpha = 1;
    return true;
  }

  desenharFixos(linha, t) {
    const e = this.m.especiais;
    if (!e) return;
    const ctx = this.m.ctx, S = this.spr;
    for (const p of e.pedrasEsquilo) {
      const s = p.st;
      if (!s?.presente || p.ty !== linha) continue;
      ctx.globalAlpha = s.a;
      const spr = this.spr3d("esquilo") || S.esquilo;
      this.blit(s.dir > 0 ? spr.d : spr.e, p.x - spr.w / 2, p.y - spr.h + (Math.sin(t * 3 + p.x) > 0.8 ? -1 : 0), spr.w, spr.h);
    }
    for (const p of e.pedrasCobra) {
      const s = p.st;
      if (!s || s.a <= 0 || p.ty !== linha) continue;
      ctx.globalAlpha = s.a;
      const spr = this.spr3d("cobra") || S.cobra, dir = p.x < p.pedraX ? -1 : 1;
      const x = p.x + (p.pedraX - p.x) * (1 - s.a) * 0.6 - spr.w / 2, y = p.y - spr.h - (1 - s.a) * 3;
      this.blit(dir > 0 ? spr.d : spr.e, x, y, spr.w, spr.h);
      if (s.estado === "fora" && s.lingua < 0) { // língua bifurcada
        ctx.fillStyle = "#d8342c";
        const lx = dir > 0 ? x + spr.w : x - 1, ly = y + 3;
        this.m.px(lx, ly); this.m.px(lx + dir, ly - 1); this.m.px(lx + dir, ly + 1);
      }
    }
    for (const p of e.ninhos) {
      const s = p.st;
      if (s?.estado !== "ninho" || p.ty !== linha) continue;
      ctx.globalAlpha = 1;
      const bicando = s.bica > 0 && Math.floor(t * 16) % 2 ? -1 : 0;
      const pp = this.spr3d("picapau") || S.picapau;
      this.blit(pp.e, p.x + 1 + bicando, p.y - 5 - (pp.h - S.picapau.h), pp.w, pp.h);
    }
    for (const p of e.tocas) {
      const s = p.st;
      if (!s?.fora || p.ty !== linha) continue;
      ctx.globalAlpha = 1;
      const spr = S.esquilo; // só a cabeça aparece na toca
      this.blitParcial(s.dir > 0 ? spr.d : spr.e, p.x - spr.w / 2 + 2, p.y - 3, spr.w, 4);
    }
    ctx.globalAlpha = 1;
  }

  desenharPicapauVoando(t) {
    const e = this.m.especiais;
    if (!e) return;
    for (const p of e.ninhos) {
      const s = p.st;
      if (s?.estado !== "voando" && s?.estado !== "voltando") continue;
      const spr = [this.spr.passaroA, this.spr.passaroM, this.spr.passaroB, this.spr.passaroM][Math.floor(t * 10) % 4];
      this.blit(spr.d, s.x - spr.w / 2, s.y - spr.h / 2, spr.w, spr.h);
      this.m.ctx.fillStyle = "#d8342c";
      this.m.px(s.x + (s.vx > 0 ? 1 : -1), s.y - 1); // cabeça vermelha
    }
  }

  // ---------- Floresta Sombria: névoa baixa e olhos no escuro ----------
  // A névoa anda bem devagar: basta refazer 15 vezes por segundo (ou se a câmera sair da parte pronta).
  // Ela fica presa ao mundo, com sobra em volta, então andar não a faz tremer. Devolve false se é hora de refazer.
  nevoaPronta(cv, t) {
    const n = cv?.feita, c = this.m.cam, C = 4;
    if (!n || t < n.t || t - n.t > qual().nevoa || c.x < (n.x0 + 0.5) * C || c.y < (n.y0 + 0.5) * C
      || c.x + c.w > (n.x0 + cv.width - 0.5) * C || c.y + c.h > (n.y0 + cv.height - 0.5) * C) return false;
    if (n.algum) this.porNevoa(cv);
    return true;
  }
  porNevoa(cv) {
    const ctx = this.m.ctx, C = 4, { x0, y0 } = cv.feita;
    ctx.imageSmoothingEnabled = true; // névoa macia
    ctx.drawImage(cv, x0 * C * 3, y0 * C * 3, cv.width * C * 3, cv.height * C * 3);
    ctx.imageSmoothingEnabled = false;
  }

  desenharNevoa(t) {
    const k = this.pesos.floresta;
    if (k < 0.05 || this.nevoaPronta(this.nevoa, t)) return;
    const m = this.m, c = m.cam, C = 4; // uma "célula" de névoa a cada 4 pixels de arte
    const x0 = Math.floor(c.x / C) - 3, y0 = Math.floor(c.y / C) - 3;
    const w = Math.ceil(c.w / C) + 7, hh = Math.ceil(c.h / C) + 7;
    if (!this.nevoa || this.nevoa.width !== w || this.nevoa.height !== hh) {
      this.nevoa = document.createElement("canvas");
      this.nevoa.width = w; this.nevoa.height = hh;
    }
    const nctx = this.nevoa.getContext("2d"), img = nctx.createImageData(w, hh), d = img.data;
    for (let j = 0; j < hh; j++) {
      for (let i = 0; i < w; i++) {
        const X = (x0 + i) * C, Y = (y0 + j) * C;
        if (m.soloEm(X, Y) !== 1) continue; // só onde o chão é da Sombria
        const n = ruido2(X / 46 + t * 0.05, Y / 30, 140) * 0.7 + ruido2(X / 17 - t * 0.09, Y / 13, 141) * 0.3;
        const a = Math.max(0, n - 0.38) * 1.3 * k;
        if (a <= 0) continue;
        const o = (j * w + i) * 4;
        d[o] = 196; d[o + 1] = 212; d[o + 2] = 204; d[o + 3] = Math.min(150, a * 255);
      }
    }
    nctx.putImageData(img, 0, 0);
    this.nevoa.feita = { t, x0, y0, algum: true };
    this.porNevoa(this.nevoa);
  }

  // Névoa das terras novas: enxofre vermelho nas Trilhas Demoníacas, fumaça escura no Reino
  // Infernal e névoa azulada na Floresta Espiritual (só onde o chão é daquela zona)
  desenharNevoaZona(cfg, t) {
    const k = this.pesos[cfg.peso] || 0;
    if (k < 0.05) return;
    this.nevoas ??= {};
    if (this.nevoaPronta(this.nevoas[cfg.zona], t)) return;
    const m = this.m, c = m.cam, C = 4;
    const x0 = Math.floor(c.x / C) - 3, y0 = Math.floor(c.y / C) - 3;
    const w = Math.ceil(c.w / C) + 7, hh = Math.ceil(c.h / C) + 7;
    let cv = this.nevoas[cfg.zona];
    if (!cv || cv.width !== w || cv.height !== hh) {
      cv = this.nevoas[cfg.zona] = document.createElement("canvas");
      cv.width = w; cv.height = hh;
    }
    const nctx = cv.getContext("2d"), img = nctx.createImageData(w, hh), d = img.data;
    let algum = false;
    for (let j = 0; j < hh; j++) {
      let tile = null, naZona = false; // a zona é a mesma no tile inteiro (4 células)
      for (let i = 0; i < w; i++) {
        const X = (x0 + i) * C, Y = (y0 + j) * C;
        if (X >> 4 !== tile) { tile = X >> 4; naZona = this.sob.zonaEm(X, Y) === cfg.zona; }
        if (!naZona) continue;
        const n = ruido2(X / cfg.escala[0] + t * cfg.vel, Y / cfg.escala[1], 150) * 0.7 + ruido2(X / 17 - t * cfg.vel * 1.6, Y / 13, 151) * 0.3;
        const a = Math.max(0, n - 0.36) * 1.4 * k;
        if (a <= 0) continue;
        const o = (j * w + i) * 4;
        d[o] = cfg.cor[0]; d[o + 1] = cfg.cor[1]; d[o + 2] = cfg.cor[2]; d[o + 3] = Math.min(cfg.max, a * 255);
        algum = true;
      }
    }
    cv.feita = { t, x0, y0, algum };
    if (!algum) return;
    nctx.putImageData(img, 0, 0);
    this.porNevoa(cv);
  }

  vigiarOlhos(dt) {
    const o = this.olhos;
    if (o) {
      o.vida += dt; o.piscar -= dt;
      if (o.piscar < -0.15) o.piscar = rnd(1.5, 3.5);
      const d = Math.hypot(o.x - this.jx, o.y - this.jy) / 16;
      if (d < 4 || o.vida > o.max || this.pesos.floresta < 0.2) o.sumindo = true;
      if (o.sumindo) { o.a -= dt * (d < 4 ? 3 : 1); if (o.a <= 0) this.olhos = null; }
      else o.a = Math.min(1, o.a + dt * 0.7);
      return;
    }
    if (this.pesos.floresta < 0.35) return;
    this.relogioOlhos = (this.relogioOlhos ?? rnd(6, 15)) - dt;
    if (this.relogioOlhos > 0) return;
    this.relogioOlhos = rnd(12, 30);
    const m = this.m, c = m.cam;
    for (let i = 0; i < 25; i++) { // um canto escuro entre as árvores, longe do jogador
      const tx = Math.floor((c.x + rnd(c.w)) / 16), ty = Math.floor((c.y + rnd(c.h)) / 16);
      if (m.tile(tx, ty) !== "T" || m.soloT[ty]?.[tx] !== 1) continue;
      const x = tx * 16 + 8 + Math.round(rnd(-2, 2)), y = ty * 16 + 11;
      if (Math.hypot(x - this.jx, y - this.jy) / 16 < 5) continue;
      this.olhos = { x, y, a: 0, vida: 0, max: rnd(5, 9), piscar: rnd(1, 3), vermelho: Math.random() < 0.3 };
      return;
    }
  }

  desenharOlhos(t) {
    const o = this.olhos;
    if (!o || o.piscar < 0) return;
    const ctx = this.m.ctx, a = o.a * (0.8 + Math.sin(t * 2) * 0.2);
    const [r, g, b] = o.vermelho ? [255, 70, 50] : [255, 230, 110];
    ctx.fillStyle = `rgba(${r},${g},${b},${(a * 0.18).toFixed(2)})`;
    for (const ox of [0, 3]) { this.m.px(o.x - 2 + ox, o.y, 3, 1); this.m.px(o.x - 1 + ox, o.y - 1, 1, 3); }
    ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(2)})`;
    this.m.px(o.x - 1, o.y); this.m.px(o.x + 2, o.y);
  }

  // ---------- Picos Gelados: rastro de pegadas enormes (o Vulto passou por aqui) ----------
  vigiarPegadas(dt) {
    this.pegadasGigantes = (this.pegadasGigantes || []).filter((p) => (p.vida += dt) < 50);
    if (this.pesos.gelo < 0.5) return;
    this.relogioPegadas = (this.relogioPegadas ?? rnd(15, 30)) - dt;
    if (this.relogioPegadas > 0) return;
    this.relogioPegadas = rnd(50, 100);
    const m = this.m, c = m.cam;
    for (let tentativa = 0; tentativa < 15; tentativa++) {
      let x = c.x + rnd(20, c.w - 20), y = c.y + c.h - rnd(10, 40); // vem de baixo da tela...
      if (Math.hypot(x - this.jx, y - this.jy) < 64) continue;
      const rastro = [];
      let ang = -Math.PI / 2 + rnd(-0.35, 0.35); // ...e segue para o norte, rumo às montanhas
      for (let i = 0; i < 16; i++) {
        const lado = i % 2 ? 1 : -1;
        const px = x + Math.cos(ang + Math.PI / 2) * lado * 3, py = y + Math.sin(ang + Math.PI / 2) * lado * 3;
        if (m.soloEm(Math.round(px), Math.round(py)) === 3 && m.tile(Math.floor(px / 16), Math.floor(py / 16)) === "N") {
          rastro.push({ x: px, y: py, vida: -i * 0.25 });
        }
        x += Math.cos(ang) * 11; y += Math.sin(ang) * 11;
        ang += rnd(-0.15, 0.15);
      }
      if (rastro.length >= 6) { this.pegadasGigantes.push(...rastro); return; }
    }
  }

  // ---------- Coisas desenhadas no chão (antes dos objetos) ----------
  desenharChao(t) {
    const ctx = this.m.ctx;
    for (const p of this.pegadasGigantes || []) {
      if (p.vida < 0) continue; // aparecem uma depois da outra
      const a = Math.min(1, p.vida * 2) * Math.min(1, (50 - p.vida) / 12) * 0.55;
      ctx.fillStyle = `rgba(110,140,178,${a.toFixed(2)})`;
      const x = Math.round(p.x), y = Math.round(p.y);
      this.m.px(x - 2, y - 1, 5, 4); this.m.px(x - 1, y + 3, 3, 1);           // planta do pé
      this.m.px(x - 3, y - 3); this.m.px(x, y - 4); this.m.px(x + 3, y - 3);    // dedos com garras
      this.m.px(x - 3, y - 4); this.m.px(x, y - 5); this.m.px(x + 3, y - 4);
    }
    this.desenharMiragem(t);
    this.desenharTocas();
    this.moradores?.desenharChao(t);
  }

  desenharTocas() { // toca cavada na areia: montinho atrás, boca funda e as marcas de quem entra e sai (3 pontos por pixel)
    if (this.pesos.deserto < 0.05) return;
    if (!this.sprToca) {
      const L = 66, A = 40, c = document.createElement("canvas"), g = (c.width = L, c.height = A, c.getContext("2d"));
      for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
        const dx = x + 0.5 - L / 2, dy = y + 0.5 - 24, r = hash2(x, y, 91), monte = Math.hypot(dx / 27, (dy + 5) / 15), chao = Math.hypot(dx / 32, (dy - 2) / 11), boca = Math.hypot(dx / 14.5, dy / 6.2);
        let cor = null;
        if (boca < 1) cor = dy < -2.6 + Math.abs(dx) * 0.12 ? "#5a3818" : boca < 0.72 ? "#0e0704" : dy > 1 ? "#6e4822" : "#2a170a"; // parede do fundo, escuro e a beirada pisada
        else if (boca < 1.22) cor = dy > 0 ? "#f2d99c" : "#8a5e2c";
        else if (monte < 1 && dy < 3) { const l = -dx * 0.5 - (dy + 5) * 1.15 + (r - 0.5) * 9; cor = l > 13 ? "#f6e0a8" : l > 5 ? "#e8c988" : l > -4 ? "#d6b06a" : "#bd9350"; }
        else if (chao < 1 && r < 1.15 - chao * 0.75) cor = r < 0.16 ? "#f0d698" : r < 0.3 ? "#c49a58" : "#dcb972";
        if (cor) { g.fillStyle = cor; g.fillRect(x, y, 1, 1); }
      }
      for (const [x, y] of [[10, 31], [15, 34], [51, 33], [57, 30], [8, 21], [59, 20]]) { g.fillStyle = "#a87c40"; g.fillRect(x, y, 3, 2); g.fillStyle = "#f2dca4"; g.fillRect(x, y - 1, 2, 1); } // torrões
      this.sprToca = c;
    }
    for (const t of this.tocasNaVista()) this.m.ctx.drawImage(this.sprToca, t.x * 3 - 33, t.y * 3 - 24);
  }
  // o grazius desliza para dentro (ou para fora) inclinado, e some atrás da beirada do buraco: primeiro a cabeça, por último o rabo
  desenharNaToca(b, spr) {
    const ctx = this.m.ctx, p = foraDaToca(b), entra = b.estado === "entrando", X = b.x * 3, Y = b.y * 3, d = b.dir, s = entra ? 1 : -1; // s: de que lado o corpo está (1 = atrás do buraco)
    const L = spr.w * 3, A = spr.h * 3, meio = -s * d * (p * 2 - 1) * L / 2; // quanto o corpo está para fora
    if (p <= 0.01) return;
    const fundo = 1 - p, incl = s * d * (0.1 + 0.34 * Math.min(1, fundo * 1.6)), mexe = Math.sin(p * 40) * 0.035;
    ctx.save();
    ctx.beginPath(); // só aparece o que está do lado de fora ou dentro da boca, nunca embaixo da areia
    if (s * d > 0) ctx.rect(X - 90, Y - 90, 92, 180); else ctx.rect(X - 2, Y - 90, 92, 180);
    ctx.ellipse(X, Y, 13.5, 5, 0, 0, 7);
    ctx.clip();
    ctx.translate(X, Y + 2);
    ctx.rotate(incl + mexe);
    ctx.drawImage(spr[d > 0 ? "d" : "e"], Math.round(meio - L / 2), -A + 2, L, A);
    ctx.restore();
    const sombra = ctx.createLinearGradient(X - s * d * 5, 0, X + s * d * 11, 0); // lá dentro é escuro
    sombra.addColorStop(0, "rgba(14,7,4,0)"); sombra.addColorStop(1, "rgba(14,7,4,.95)");
    ctx.fillStyle = sombra; ctx.beginPath(); ctx.ellipse(X, Y, 14, 6, 0, 0, 7); ctx.fill();
    // a beirada da frente passa por cima do corpo
    ctx.save(); ctx.beginPath(); ctx.rect(X - 15, Y + 4, 30, 5); ctx.clip();
    if (this.sprToca) ctx.drawImage(this.sprToca, X - 33, Y - 24);
    ctx.restore();
  }

  // ---------- Deserto: a miragem ----------
  // De longe, água azul tremulando com palmeiras; chegando perto ela some, e no lugar só tem areia.
  desenharMiragem(t) {
    const mg = this.m.m.miragem;
    if (!mg) return;
    const cx = mg.x * 16 + 8, cy = mg.y * 16 + 8;
    const v = this.vista;
    if (cx + 80 < v.x0 || cx - 80 > v.x1 || cy + 60 < v.y0 || cy - 60 > v.y1) return;
    const dist = Math.hypot(cx - this.jx, cy - this.jy) / 16;
    const a = clamp((dist - 3) / 6, 0, 1) * 0.8;
    if (a <= 0.01) return;
    const ctx = this.m.ctx, rx = 44, ry = 20;
    // água: faixas horizontais que tremem com o calor
    for (let dy = -ry; dy <= ry; dy++) {
      const meia = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2) + Math.sin(dy * 0.9 + t * 2) * 2);
      if (meia <= 0) continue;
      const tremor = Math.round(Math.sin(t * 3.2 + dy * 0.7) * 1.5);
      const borda = Math.abs(dy) > ry - 3;
      ctx.fillStyle = borda ? `rgba(190,225,255,${(a * 0.7).toFixed(2)})` : `rgba(56,140,240,${(a * (0.8 + Math.sin(dy + t * 4) * 0.1)).toFixed(2)})`;
      this.m.px(cx - meia + tremor, cy + dy, meia * 2, 1);
      if (!borda && (dy + Math.floor(t * 6)) % 5 === 0) {
        ctx.fillStyle = `rgba(220,240,255,${(a * 0.6).toFixed(2)})`;
        this.m.px(cx - meia * 0.5 + tremor * 2, cy + dy, meia * 0.6, 1);
      }
    }
    // palmeiras na beira (e o reflexo delas), tremendo fatia por fatia
    const palmas = this.m.arv?.listas.palmeira.map((n) => this.m.arv.pegar(n, 0));
    if (!palmas || (this.m.pintor?.vivo && palmas.some((p) => !p.pronta))) return; // o pintor entrega já já
    for (const [i, ox] of [[0, -30], [1, 24], [2, 6]].map(([i, o]) => [i, o])) {
      const spr = palmas[i % palmas.length], base = cy - ry + 4 + (i === 2 ? -4 : 0);
      for (let r = 0; r < spr.height; r++) {
        const tremor = Math.round(Math.sin(t * 4 + r * 0.6 + i) * 1.2);
        const X = (cx + ox - spr.width / 2 + tremor) * 3, img = spr.img;
        ctx.globalAlpha = a * 0.85;
        ctx.drawImage(img, 0, r * 3, img.width, 3, X, (base - spr.height + r) * 3, spr.width * 3, 3);
        ctx.globalAlpha = a * 0.3; // reflexo de cabeça para baixo na água
        ctx.drawImage(img, 0, r * 3, img.width, 3, X, (base + spr.height - r) * 3, spr.width * 3, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Ajudantes de desenho ----------
  sprVoo(b) {
    const s = this.spr, f = b.fase;
    switch (b.tipo.voa) {
      case "borboleta": return s.borboletas[b.cor][Math.floor(f * 9) % 2];
      case "bando": return [s.passaroA, s.passaroM, s.passaroB, s.passaroM][Math.floor(f * 8) % 4];
      case "circula": return Math.floor(f * 0.5) % 5 === 0 ? (Math.floor(f * 5) % 2 ? s.abutreB : s.abutre) : s.abutre;
      case "morcego": return Math.floor(f * 12) % 2 ? s.morcegoA : s.morcegoB;
    }
    return null;
  }

  posVoo(b) {
    if (b.tipo.voa === "circula") return { x: b.cx + Math.cos(b.ang) * b.raio, y: b.cy + Math.sin(b.ang) * b.raio * 0.6 };
    return { x: b.x, y: b.y };
  }

  sombraChao(x, y, meio) {
    if (this.semSombra) return; // na primeira pessoa a sombra deitada não faz sentido
    const ctx = this.m.ctx, a = ctx.globalAlpha;
    ctx.globalAlpha = a * 0.25;
    ctx.fillStyle = "#000";
    this.m.px(Math.round(x - meio), Math.round(y - 1), meio * 2, 2);
    ctx.globalAlpha = a;
  }

  blit(img, x, y, w, h) {
    const E = 3;
    this.m.ctx.drawImage(img, Math.round(x) * E, Math.round(y) * E, w * E, h * E);
  }

  blitParcial(img, x, y, w, h) { // só a parte de cima (o resto está "dentro" da água)
    const E = 3, k = Math.max(1, Math.round(img.width / w)); // os desenhos novos têm o dobro de pixels
    this.m.ctx.drawImage(img, 0, 0, w * k, h * k, Math.round(x) * E, Math.round(y) * E, w * E, h * E);
  }
}
export { TIPOS }; // (para os testes automáticos)
