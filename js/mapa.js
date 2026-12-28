// Renderização do mapa: terrenos em pixel art 16x16, ampliados 3x (tiles de 48px).
//
// Como funciona:
// 1. Cada tile vira um "solo" (grama, areia, neve...).
// 2. O chão é pintado pixel a pixel, em pedaços, numa linha separada do processador (pintor.js),
//    com as bordas entre terrenos levemente onduladas, para não parecer um tabuleiro.
// 3. A cada quadro, desenhamos por cima só o que se mexe (grama balançando, água,
//    lava, brilhos) e os objetos altos (árvores, rochas, casas) na ordem certa
//    de profundidade em relação ao personagem.
import { aj, qual } from "./ajustes.js";
import { desenharPersonagem, Ocioso } from "./personagem.js"; // this.heroi: quem o jogador escolheu (herois.js)
import { criarArvores, MUSGO, RAIZ } from "./arvores.js";
import { criarConstrucoes } from "./construcoes.js";
import { Finos, pintarFino } from "./finos.js";
import { luz } from "./dia.js";
import { nomeDe } from "./escolha.js";
import { Pintor } from "./pintor.js";

const P = 16;          // pixels de arte por tile
const ESC = 3;         // ampliação
const T = P * ESC;     // tamanho do tile na tela (48px)
const GUARDADOS = 60;  // pedaços de chão guardados na memória (os mais longe são descartados)
const CS = 256;        // o chão é pintado em pedaços de 256x256 pixels de arte (16x16 tiles), só quando aparecem

// ---------- Ruído ----------
function h(x, y, s = 0) { // hash determinístico: mesmo lugar = mesmo detalhe, sempre
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function ruido(x, y, s = 0) { // ruído suave (manchas, ondulações)
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi, s), b = h(xi + 1, yi, s), c = h(xi, yi + 1, s), d = h(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

// ---------- Solos e cores ----------
const GR = 0, FL = 1, AR = 2, NE = 3, CI = 4, CA = 5, AG = 6, LA = 7;
const ES = 8, DM = 9, DS = 10, FO = 11; // Parte 9: espiritual, cinzas demoníacas, desfiladeiro, trilha de fogo
const TR = 12, AF = 13, PL = 14, PE = 15, FG = 16, DU = 17, RV = 18; // Parte 10: selva, água funda, planalto, pedregoso, fogo, dunas, ravina
const SOLO = { G: GR, F: FL, D: AR, N: NE, V: CI, L: LA, "~": AG, "=": AG, ".": CA, E: ES, Q: DM, J: DS, ",": FO, M: LA,
  O: TR, w: AF, Y: AG, I: PL, P: PE, K: FG, k: FG, d: DU, v: RV };
const ehAguaS = (s) => s === AG || s === AF;
export { SOLO, ES, DM, DS, FO, TR, AF, PL, PE, FG, DU, RV, h as hashMapa, alturaSolo };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Beta 4.0 · Parte 11: relevo fininho do chão (vale para as duas visões).
// Cada solo ganha uma "altura" de pixel (tufos de grama, ondinhas e cristas de duna, montinhos de neve,
// pedrinhas do cascalho...). A luz vem do alto à esquerda: o lado de cima/esquerda de cada saliência
// fica mais claro e o de baixo/direita mais escuro. Assim o chão deixa de ser liso, sem perder o pixel art.
function alturaSolo(g, X, Y) {
  switch (g) {
    case GR: case FL: case TR: case PL: case ES: // tufos de grama
      return ruido(X / 1.6, Y / 1.6, 70) * 1.2 + ruido(X / 4.5, Y / 4.5, 71) * 1.1;
    case AR: // ondinhas de vento na areia
      return Math.sin(X * 0.55 + Y * 0.3 + ruido(X / 10, Y / 10, 72) * 5) * 0.9 + ruido(X / 3, Y / 3, 77) * 0.5;
    case DU: { // dunas: corpo grande (com crista) e ondinhas por cima
      const b = X * 0.05 + Y * 0.085 + ruido(X / 34, Y / 34, 73) * 5;
      const corpo = Math.sin(b) + 0.35 * Math.sin(2 * b + 1.2); // um lado mais íngreme que o outro
      return corpo * 5 + Math.sin(X * 0.62 + Y * 0.34 + ruido(X / 9, Y / 9, 53) * 5) * 0.8;
    }
    case NE: return ruido(X / 5, Y / 5, 74) * 2.2 + ruido(X / 1.8, Y / 1.8, 78) * 0.5; // montinhos de neve
    case CA: return ruido(X / 1.5, Y / 1.5, 75) * 1.4;                               // trilha batida com pedrisco
    case PE: case CI: case DM: case DS: case FG: case FO: case RV:
      return ruido(X / 2.2, Y / 2.2, 76) * 1.6 + ruido(X / 6, Y / 6, 79) * 1.2;      // chão de pedra e cinza
  }
  return 0;
}
const FORCA_RELEVO = { [GR]: 0.17, [FL]: 0.17, [TR]: 0.17, [PL]: 0.15, [ES]: 0.15, [AR]: 0.16, [DU]: 0.2, [NE]: 0.09, [CA]: 0.16,
  [PE]: 0.16, [CI]: 0.14, [DM]: 0.14, [DS]: 0.14, [FG]: 0.14, [FO]: 0.14, [RV]: 0.12 };
const pal = (...hs) => hs.map(rgb);

const CORES = { // do mais escuro para o mais claro
  [GR]: pal("#3e8a37", "#4d9c41", "#5bab4a", "#74c25a"),
  [FL]: pal("#22492a", "#2b5a30", "#356a36", "#447c3e"),
  [AR]: pal("#c49d55", "#d8b56a", "#e4c47a", "#f0d898"),
  [NE]: pal("#a6c3d9", "#c9ddec", "#e2eef6", "#fbfdff"),
  [CI]: pal("#2a1c19", "#3a2722", "#4a332c", "#5a4136"),
  [CA]: pal("#94703f", "#ab8650", "#bf9b62", "#d3b47e"),
  [AG]: pal("#2a5db5", "#3270cc", "#3e84de", "#69a7ee"),
  [LA]: pal("#e8501a", "#ff7a1a", "#ffa52c", "#ffd651"),
  [ES]: pal("#1f5860", "#2a6f76", "#33818a", "#4fa3a6"),
  [DM]: pal("#150b0d", "#1f1115", "#2a171b", "#3a2024"),
  [DS]: pal("#5e2618", "#783424", "#8f4430", "#a8583c"),
  [FO]: pal("#2a0c06", "#55180a", "#7e280e", "#b04414"),
  [TR]: pal("#2c7e26", "#3a9632", "#4cae40", "#74d058"),
  [AF]: pal("#0c2462", "#122e76", "#1a3a8a", "#2a52a4"),
  [PL]: pal("#26332f", "#2f3e3a", "#394a45", "#4e6660"),
  [PE]: pal("#6a6158", "#80776c", "#958b80", "#b0a698"),
  [FG]: pal("#4a1a0a", "#66260e", "#843412", "#b0501a"),
  [DU]: pal("#cf9a52", "#deac62", "#ebbe78", "#f6d498"),
  [RV]: pal("#040303", "#0c0808", "#181212", "#2a2220"),
};
const LABIO = { [GR]: rgb("#2f6e2c"), [FL]: rgb("#173a1f"), [ES]: rgb("#143e48"), [TR]: rgb("#1c6418"), [PL]: rgb("#1a2422") }; // borda escura da grama
const PEDRA_ESP = pal("#5e6e80", "#8696a8", "#9eaec0", "#c4d2de"); // caminho da Floresta Espiritual
const VEIO = pal("#4a0e0c", "#8a1e12", "#d0401a"); // veios vermelhos no chão demoníaco
const FOLHAS = pal("#8a6a2a", "#a5662a", "#6f7a2a");
const ESPUMA = rgb("#d6ecff"), RASO = rgb("#5d9de8");
const CROSTA = rgb("#4a1a10"), CROSTA2 = rgb("#b8320f");
const RACHA = rgb("#1a100e"), BRASA = rgb("#e8601e");
const GELO = pal("#8ec3e3", "#b5dcf0");

const TUFO = { [GR]: ["#3a7f33", "#5fb04a", "#8fd46a"], [FL]: ["#1c4024", "#2f6232", "#4f8c44"], [ES]: ["#174a52", "#3e9aa0", "#9ee8e0"],
  [TR]: ["#237020", "#4cb83e", "#94e06a"], [PL]: ["#1c2826", "#3a5450", "#6aaab8"] };

// ---------- Sprites dos objetos ----------
function criarSprite(linhas, paleta, seed = 0, textura = null) {
  const c = document.createElement("canvas");
  c.width = linhas[0].length; c.height = linhas.length;
  const ctx = c.getContext("2d");
  linhas.forEach((linha, y) => [...linha].forEach((ch, x) => {
    if (ch === ".") return;
    const k = textura ? textura(ch, x, y, h(x, y, seed)) : ch;
    ctx.fillStyle = paleta[k];
    ctx.fillRect(x, y, 1, 1);
  }));
  return c;
}

const CASA = [
  "....KKKKKKKK....",
  "...KRRRRRRRRK...",
  "..KRRrRRRRrRRK..",
  ".KRRRRRRRRRRRRK.",
  "KRRrRRRRRRRRrRRK",
  "KrrrrrrrrrrrrrrK",
  "KKKKKKKKKKKKKKKK",
  ".KCCCCCXXCCCCCK.",
  ".KCbBCXXXXCbBCK.",
  ".KCbbCCXXCCbbCK.",
  ".KCCCCKKKKCCCCK.",
  ".KcCCCKddKCCCcK.",
  ".KccccKddKccccK.",
  ".KKKKKKddKKKKKK.",
  "................",
];

const MURAL = [ // onde o jogador prega um bilhete; o "p" é o papel (só aparece no mural com bilhete)
  "KKKKKKKKKKKKKKKKKK",
  "KccccccccccccccccK",
  "KKKKKKKKKKKKKKKKKK",
  ".KbbbbbbbbbbbbbbK.",
  ".KbbbpppppbbbbbbK.",
  ".KbbbpppppbbbbbbK.",
  ".KbbbpppppbbbbbbK.",
  ".KbbbpppppbbbbbbK.",
  ".KbbbbbbbbbbbbbbK.",
  ".KKKKKKKKKKKKKKKK.",
  "..KmK........KmK..",
  "..KnK........KnK..",
  "..KnK........KnK..",
];

const PLACA = [
  "..KKKKKKKKKKKK..",
  ".KbbbbbbbbbbbbK.",
  ".KbbAbbbbbbBbbK.",
  ".KbAAAAbbAAAAbK.",
  ".KbbAbbbbbbBbbK.",
  ".KccccccccccccK.",
  "..KKKKKmnKKKKK..",
  ".......mn.......",
  ".......mn.......",
  ".......mn.......",
  "......KmnK......",
];

// Pedra antiga em pé (menir), com símbolos gravados que brilham quando o jogador chega perto
function criarMenir(semente) {
  const w = 10, hh = 20 + Math.floor(h(semente, 1) * 5);
  const c = document.createElement("canvas");
  c.width = w; c.height = hh;
  const ctx = c.getContext("2d");
  const cores = pal("#2b2a2e", "#5e5c58", "#7d7a74", "#a3a099", "#c4c1ba");
  const inclina = h(semente, 2) < 0.5 ? 0 : 1;
  const dentro = (x, y) => {
    const topo = y < 4 ? Math.abs(x + 0.5 - w / 2) > 1 + y * 1.1 : false; // topo arredondado
    return !topo && x >= 1 + (y < hh / 2 ? inclina : 0) && x <= w - 2 + (y < hh / 2 ? inclina : 0) - (y > hh - 3 ? 0 : 0);
  };
  const simbolos = [];
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      if (!dentro(x, y)) continue;
      const borda = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1);
      let k = borda ? 0 : x < w / 2 ? 3 : 2;
      if (!borda && h(x, y, semente + 3) < 0.1) k = Math.max(1, k - 1);
      if (!borda && y > hh - 6 && h(x, y, semente + 4) < 0.55 - (hh - y) * 0.06) { // musgo subindo pela base
        ctx.fillStyle = h(x, y, semente + 5) < 0.5 ? "#2f6a2a" : "#4a8a38";
        ctx.fillRect(x, y, 1, 1);
        continue;
      }
      const cc = cores[k];
      ctx.fillStyle = `rgb(${cc[0]},${cc[1]},${cc[2]})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // símbolos gravados (espiral, olho, traços)
  const desenhos = [
    [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]],
    [[1, 0], [0, 1], [2, 1], [1, 2], [1, 1]],
    [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2], [1, 1]],
    [[1, 0], [1, 1], [1, 2], [0, 1], [2, 1]],
  ];
  for (let i = 0; i < 2; i++) {
    const forma = desenhos[Math.floor(h(semente, 10 + i) * desenhos.length)];
    const ox = 3 + inclina, oy = 5 + i * 6;
    for (const [dx, dy] of forma) { simbolos.push([ox + dx, oy + dy]); ctx.fillStyle = "#3a3836"; ctx.fillRect(ox + dx, oy + dy, 1, 1); }
  }
  c.simbolos = simbolos;
  return c;
}

function criarAltar() {
  const w = 18, hh = 11;
  const c = document.createElement("canvas");
  c.width = w; c.height = hh;
  const ctx = c.getContext("2d");
  const cor = (hex) => { ctx.fillStyle = hex; };
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const tampo = y < 6, frente = y >= 6;
      if ((y === 0 || y === hh - 1) && (x < 2 || x > w - 3)) continue;
      const borda = x === 0 || x === w - 1 || y === 0 || y === hh - 1 || y === 6;
      cor(borda ? "#2b2a2e" : tampo ? (h(x, y, 7) < 0.1 ? "#8d8a82" : "#a8a59c") : (h(x, y, 8) < 0.12 ? "#55534e" : "#6e6b64"));
      if (frente && !borda && y > 8 && h(x, y, 9) < 0.4) cor("#3f7a35");
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // círculo gravado no tampo
  const simbolos = [];
  for (const [dx, dy] of [[-2, 0], [2, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [0, 0]]) {
    const x = 9 + dx * 1.5, y = 3 + dy;
    simbolos.push([Math.round(x), Math.round(y)]);
    cor("#4a4844"); ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  c.simbolos = simbolos;
  return c;
}

function criarSprites() {
  const casa = criarSprite(CASA, {
    K: "#2a1e24", R: "#d8343a", r: "#9e2229", C: "#f4ecd8", c: "#d8ccb0",
    X: "#e23b3b", b: "#7ec8f0", B: "#d8f2ff", d: "#7a4a24",
  });

  const placa = criarSprite(PLACA, { K: "#2a1608", b: "#b07a40", A: "#5a3418", B: "#5a3418", c: "#7a4a24", m: "#7a4a24", n: "#55321a" });
  const mural = (p) => criarSprite(MURAL, { K: "#2a1608", b: "#b88a54", c: "#8a4c34", m: "#7a4a24", n: "#55321a", p });
  const muralVazio = mural("#b88a54"), muralCheio = mural("#fbf2d8");
  const menires = [0, 1, 2, 3].map((i) => criarMenir(500 + i * 11));
  const altar = criarAltar();

  return { casa, placa, muralVazio, muralCheio, menires, altar };
}

// ---------- Montanhas ----------
// Cada montanha é gerada pixel a pixel: sai do chão com grama (ou areia, neve, cinza,
// conforme o terreno em volta), passa por uma faixa de terra, sobe em rocha e, no alto,
// pega neve. São mais largas e altas que um tile, então as vizinhas se sobrepõem e
// formam uma cordilheira contínua, em vez de uma grade de triângulos.
const MW = 32; // largura da montanha em pixels de arte (passa 8px para cada lado do tile)
const VARIANTES_M = 6;
const ROCHAS_M = { // da mais clara para a mais escura; "neve" = fração da altura coberta de neve
  cinza: { r: pal("#d3d0c8", "#aeaba3", "#8a877f", "#66645e", "#45443f"), neve: 0 }, // Parte 13: neve só perto do gelo ("neve")
  neve: { r: pal("#b9bfcc", "#8f96a5", "#6b7181", "#4c5061", "#333646"), neve: 0.45 },
  arenito: { r: pal("#f2cd90", "#dba868", "#b98249", "#8f5f33", "#603f22"), neve: 0 },
  basalto: { r: pal("#9c7f72", "#6f5a50", "#43352f", "#2d2220", "#1a1210"), neve: 0 },
  infernal: { r: pal("#b85a44", "#8e3e30", "#642a22", "#421a16", "#22100d"), neve: 0 },
  espiritual: { r: pal("#c8d4e0", "#9aaabc", "#73849a", "#52607a", "#323c52"), neve: 0 },
  terra: { r: pal("#c89a62", "#a07648", "#7a5634", "#563a22", "#342212"), neve: 0 },    // picos da Selva das Cachoeiras
  ardosia: { r: pal("#8a9aa8", "#64727e", "#48545e", "#323b44", "#1c2228"), neve: 0 },  // Planalto das Tempestades
  granito: { r: pal("#d0c8bc", "#a8a094", "#827a70", "#5c564e", "#3a3630"), neve: 0 },  // Rochedos de Cristal
};
const NEVE_M = pal("#ffffff", "#e6f0f8", "#c3d6e6", "#94afc6"); // luz, luz 2, sombra, contorno
const TERRA_M = {
  [AR]: pal("#8a6436", "#a37a46", "#bb9258"),
  [CI]: pal("#1c1312", "#2a1c19", "#3a2722"),
  [NE]: pal("#4e4850", "#665d62", "#7d7378"), // terra congelada
  [DM]: pal("#120808", "#1e0e0e", "#2c1414"),
  [DS]: pal("#3a160e", "#4e2014", "#64301c"),
  [ES]: pal("#1a3038", "#24404a", "#30525e"),
  [TR]: pal("#3a2a14", "#4e3a1c", "#644c26"),
  [PL]: pal("#1e2624", "#28322f", "#34403c"),
  [PE]: pal("#4a443e", "#5c554e", "#70685e"),
  [FG]: pal("#2a1008", "#3e180c", "#562210"),
  outra: pal("#5e4126", "#7a5732", "#95703f"),
};

function criarMontanha(tipo, base, k, cobertura = null) {
  const seed = 400 + k * 31 + base * 7 + tipo.length * 3;
  const H = 18 + Math.floor(h(k, base, seed) * 11);     // 18 a 28 de altura
  const cx = 16 + Math.round((h(k, 3, seed) - 0.5) * 6); // pico um pouco fora do centro
  const R = ROCHAS_M[tipo].r;
  // pedrinhas soltas: sem neve; em vez dela, musgo (perto das matas) ou raízes (perto de árvores)
  const fracNeve = cobertura ? 0 : ROCHAS_M[tipo].neve;
  const musgo = cobertura === "musgo" ? MUSGO.claro : cobertura === "musgoEscuro" ? MUSGO.escuro : null;
  const solo = CORES[base], terra = TERRA_M[base] || TERRA_M.outra;
  const escurece = (c, f) => c.map((v) => Math.round(v * f));

  // Silhueta: morro largo com o cume arredondado + um ombro mais baixo de um dos lados,
  // com a borda levemente serrilhada (rocha) e as encostas de baixo bem abertas
  const perfil = (d, alt, larg) => { const u = Math.min(1.2, d / larg); return alt * (0.3 * u + 0.7 * u ** 1.7); };
  const lado = h(k, 4, seed) < 0.5 ? -1 : 1;
  const sx = cx + lado * (7 + Math.floor(h(k, 5, seed) * 3)), sh = H * (0.55 + h(k, 6, seed) * 0.15);
  const topo = [];
  for (let x = 0; x < MW; x++) {
    const d = Math.abs(x + 0.5 - cx);
    let yt = perfil(d, H - 1, 15) + (ruido(x / 2.3, k, seed) - 0.5) * 3 * Math.min(1, d / 3);
    yt = Math.min(yt, H - sh + perfil(Math.abs(x + 0.5 - sx), sh, 10) + (ruido(x / 2, k, seed + 1) - 0.5) * 2);
    yt = Math.max(0, Math.round(yt));
    if (x === 0 || x === MW - 1) yt = Math.max(yt, H - 3);
    topo.push(Math.min(yt, H - 1));
  }
  const fora = (x, y) => x < 0 || x >= MW || y < topo[x];

  const img = new ImageData(MW, H), dd = img.data;
  for (let x = 0; x < MW; x++) {
    const d = Math.abs(x + 0.5 - cx), borda = 16 - d;
    // a grama sobe pelas encostas (mais nas beiradas); a terra é uma faixa fina e falhada logo acima
    const gramaAlt = 4 + ruido(x / 3, 1, seed + 2) * 3 + (h(x, 1, seed + 2) < 0.35 ? 2 : 0) + Math.max(0, 7 - borda) * 1.1;
    const terraAlt = gramaAlt + 0.6 + ruido(x / 2, 2, seed + 3) * 1.8;
    const neveY = fracNeve ? H * fracNeve + (ruido(x / 2, 3, seed + 4) - 0.5) * 5 + (h(x, 0, seed + 5) < 0.3 ? 2 : 0) : -9;
    for (let y = topo[x]; y < H; y++) {
      const hb = H - 1 - y, r = h(x, y, seed + 6);
      const luz = x + 0.5 < cx + (ruido(y / 3, 4, seed + 7) - 0.5) * 2.5; // luz vem da esquerda
      const contorno = fora(x, y - 1) || fora(x - 1, y) || fora(x + 1, y);
      let c;
      if (hb < gramaAlt) { // base: o mesmo chão de volta, para a montanha "brotar" dele
        // sem contorno: a grama da encosta se funde com o chão em volta
        if (contorno && hb >= 3) c = r < 0.5 ? solo[0] : solo[1];
        else if (hb >= gramaAlt - 1 && r < 0.5) c = solo[0];
        else c = r < 0.08 ? solo[0] : r > 0.93 ? solo[3] : luz ? solo[2] : solo[1];
      } else if (hb < terraAlt) { // faixa de terra, com pedrinhas
        c = contorno ? escurece(terra[0], 0.75) : r < 0.12 ? R[2] : luz ? terra[2] : terra[1];
        if (!contorno && r > 0.6) c = r > 0.8 ? solo[1] : R[luz ? 1 : 3]; // grama e rocha se misturando na terra
      } else if (y < neveY) { // neve no alto
        c = contorno ? (luz ? NEVE_M[1] : NEVE_M[3]) : luz ? (r < 0.1 ? NEVE_M[1] : NEVE_M[0]) : (r < 0.15 ? NEVE_M[3] : NEVE_M[2]);
      } else { // rocha
        if (contorno) c = R[4];
        else {
          let i = luz ? (ruido(x / 3, y / 3, seed + 8) < 0.45 ? 0 : 1) : (ruido(x / 3, y / 3, seed + 8) < 0.5 ? 2 : 3);
          if (Math.abs(ruido((x + y * 0.7) / 3, y / 5, seed + 9) - 0.5) < 0.035) i = Math.min(4, i + 2); // fendas
          else if (r < 0.06) i = Math.min(4, i + 1);
          c = R[i];
          if (y < neveY + 2 && r < 0.35) c = luz ? NEVE_M[1] : NEVE_M[2]; // neve se desfazendo na rocha
          if (musgo) { // musgo no alto e em manchas no lado da sombra
            const mY = topo[x] + 2 + (H - topo[x]) * 0.3 + (ruido(x / 2, 5, seed + 10) - 0.5) * 3; // musgo cobrindo o alto
            const mancha = ruido(x / 2.5, y / 2.5, seed + 11) > (luz ? 0.75 : 0.66);
            if (y < mY || mancha) c = musgo[luz ? (r < 0.3 ? 2 : 1) : (r < 0.3 ? 1 : 0)];
          }
        }
      }
      const o = (y * MW + x) * 4;
      dd[o] = c[0]; dd[o + 1] = c[1]; dd[o + 2] = c[2]; dd[o + 3] = 255;
    }
  }
  if (cobertura === "raizes") { // raízes da árvore vizinha passando por cima da base da pedra
    const pinta = (x, y, c) => {
      if (x < 0 || x >= MW || y < 0 || y >= H || dd[(y * MW + x) * 4 + 3] === 0) return;
      const o = (y * MW + x) * 4; dd[o] = c[0]; dd[o + 1] = c[1]; dd[o + 2] = c[2];
    };
    for (let i = 0; i < 3; i++) {
      const lado = (i + k) % 2 ? 1 : -1;
      let x = lado > 0 ? 2 + i * 2 : MW - 3 - i * 2, y = H - 7 - i * 2 + Math.floor(h(i, 7, seed) * 2);
      const comp = 8 + Math.floor(h(i, 8, seed) * 6);
      for (let j = 0; j < comp; j++) {
        x += lado;
        if (j % 3 === 2) y += 1;
        pinta(x, y - 1, RAIZ[0]); pinta(x, y, RAIZ[j < comp / 2 ? 3 : 2]); pinta(x, y + 1, RAIZ[0]);
      }
    }
  }
  const cv = document.createElement("canvas");
  cv.width = MW; cv.height = H;
  cv.getContext("2d").putImageData(img, 0, 0);
  const alto = Math.min(...topo);
  cv.pico = { x: topo.indexOf(alto), y: alto };
  return cv;
}

// A mesma montanha no traço fino (3 pontos por pixel de arte): mesma silhueta, com arestas, fendas e neve escorrida.
function pintarMontanha(nome) {
  const [, tipo, b, kk, cob] = nome.split(":"), base = +b, k = +kk, S = 3;
  const seed = 400 + k * 31 + base * 7 + tipo.length * 3;
  const H = 18 + Math.floor(h(k, base, seed) * 11), cx = 16 + Math.round((h(k, 3, seed) - 0.5) * 6), R = ROCHAS_M[tipo].r;
  const fracNeve = cob !== "null" ? 0 : ROCHAS_M[tipo].neve, musgo = cob === "musgo" ? MUSGO.claro : cob === "musgoEscuro" ? MUSGO.escuro : null;
  const solo = CORES[base], terra = TERRA_M[base] || TERRA_M.outra, W = MW * S, A = H * S;
  const tomDe = (p, i, X, Y) => p[Math.max(0, Math.min(p.length - 1, Math.floor(i + 0.3 + h(X, Y, seed + 6) * 0.4)))];
  const perfil = (d, alt, larg) => { const u = Math.min(1.2, d / larg); return alt * (0.3 * u + 0.7 * u ** 1.7); };
  const lado = h(k, 4, seed) < 0.5 ? -1 : 1;
  const sx = cx + lado * (7 + Math.floor(h(k, 5, seed) * 3)), sh = H * (0.55 + h(k, 6, seed) * 0.15), topo = [];
  for (let X = 0; X < W; X++) {
    const x = X / S, d = Math.abs(x + 0.17 - cx);
    let yt = perfil(d, H - 1, 15) + (ruido(x / 2.3, k, seed) - 0.5) * 3 * Math.min(1, d / 3);
    yt = Math.min(yt, H - sh + perfil(Math.abs(x + 0.17 - sx), sh, 10) + (ruido(x / 2, k, seed + 1) - 0.5) * 2) + (ruido(x * 1.4, 7, seed) - 0.5) * 0.9;
    if (X < S || X >= W - S) yt = Math.max(yt, H - 3);
    topo.push(Math.max(0, Math.min(A - 1, Math.round(yt * S))));
  }
  const fora = (X, Y) => X < 0 || X >= W || Y < topo[X];
  // arestas que descem do pico, abrindo para os lados
  const aresta = (x, y) => Math.abs(ruido((x - cx) / (y * 0.16 + 2.2) + 9, y / 8, seed + 8) - 0.5) * 2.4;
  const relevo = (x, y) => aresta(x, y) + ruido(x / 2.2, y / 2.6, seed + 9) * 0.8 + ruido(x, y, seed + 12) * 0.35;
  const cores = new Uint8ClampedArray(W * A * 4);
  const pinta = (X, Y, c) => { const o = (Y * W + X) * 4; cores[o] = c[0]; cores[o + 1] = c[1]; cores[o + 2] = c[2]; cores[o + 3] = 255; };
  for (let X = 0; X < W; X++) {
    const x = X / S, borda = 16 - Math.abs(x + 0.17 - cx);
    const gramaAlt = 3.6 + ruido(x / 3, 1, seed + 2) * 3 + h(X, 1, seed + 2) * 1.3 + Math.max(0, 7 - borda) * 1.1;
    const terraAlt = gramaAlt + 0.5 + ruido(x / 2, 2, seed + 3) * 2;
    const neveY = fracNeve ? H * fracNeve + (ruido(x / 2, 3, seed + 4) - 0.5) * 6 + ruido(x * 1.3, 1, seed + 5) * 2.4 : -9;
    for (let Y = topo[X]; Y < A; Y++) {
      const y = Y / S, hb = H - y, d = relevo(x, y) - relevo(x + 0.7, y + 0.8), lateral = Math.max(-1, Math.min(1, (x - cx - (ruido(y / 3, 4, seed + 7) - 0.5) * 3) / 5));
      const contorno = fora(X, Y - 1) || fora(X - 1, Y) || fora(X + 1, Y);
      let c;
      if (hb < gramaAlt) { // o chão de volta subindo pela encosta, em tufos
        c = tomDe(solo, 1.4 - lateral * 0.5 + (ruido(x * 1.1, y * 0.8, seed + 13) - 0.5) * 2.4 - (hb > gramaAlt - 0.5 ? -0.8 : 0) - (contorno && hb >= 3 ? 1 : 0), X, Y);
      } else if (hb < terraAlt) c = h(X >> 1, Y >> 1, seed + 6) < 0.14 ? R[2] : tomDe(terra, 1 - lateral * 0.8 + d * 2, X, Y);
      else if (y < neveY) c = contorno ? NEVE_M[lateral < 0 ? 1 : 3] : tomDe(NEVE_M, 0.9 + lateral * 0.95 - d * 2.6 + (y > neveY - 0.5 ? 0.8 : 0), X, Y);
      else {
        c = contorno ? R[4] : tomDe(R, 1.55 + lateral * 1.05 - d * 3 + (y < neveY + 0.7 ? 1 : 0) + (aresta(x, y) < 0.07 ? 1.6 : 0), X, Y);
        if (musgo && !contorno) {
          const mY = topo[X] / S + 2 + (H - topo[X] / S) * 0.3 + (ruido(x / 2, 5, seed + 10) - 0.5) * 3;
          if (y < mY + h(X, Y, seed) || ruido(x / 2.5, y / 2.5, seed + 11) > (lateral < 0 ? 0.75 : 0.66)) c = tomDe(musgo, 1 - lateral * 0.7 + d * 2.4, X, Y);
        }
      }
      pinta(X, Y, c);
    }
  }
  if (cob === "raizes") for (let i = 0; i < 3; i++) { // raízes da árvore vizinha por cima da base
    const l = (i + k) % 2 ? 1 : -1, comp = (8 + Math.floor(h(i, 8, seed) * 6)) * S;
    let X = l > 0 ? (2 + i * 2) * S : W - (3 + i * 2) * S, y = A - (7 + i * 2) * S;
    for (let j = 0; j < comp; j++) {
      X += l; y += 0.3 + (ruido(j / 5, i, seed) - 0.5) * 0.9;
      const g = Math.max(1, Math.round(3.4 - (j / comp) * 2.4));
      for (let q = -1; q <= g; q++) { const Y = Math.round(y) + q; if (Y >= 0 && Y < A && !fora(X, Y) && X >= 0 && X < W) pinta(X, Y, q < 0 || q === g ? RAIZ[0] : RAIZ[q === 0 ? 3 : 2]); }
    }
  }
  const alto = Math.min(...topo);
  return { w: W, h: A, cores, pico: { x: Math.floor(topo.indexOf(alto) / S), y: Math.floor(alto / S) } };
}
export const pintarObjeto = (nome) => (nome.startsWith("montanha:") ? pintarMontanha(nome) : pintarFino(nome));

// ---------- Mapa ----------
export class Mapa {
  constructor(canvas, dadosMapa) {
    this.ctx = canvas.getContext("2d");
    this.w = canvas.width; this.h = canvas.height;
    this.m = dadosMapa;
    this.pos = { x: 0, y: 0 };
    this.vis = { x: 0, y: 0 };
    this.dir = "baixo";
    this.passos = 0;
    this.pegadas = [];
    this.sprites = { ...criarSprites(), ...criarConstrucoes() };
    this.darNomes();
    this.finos = new Finos(pintarObjeto);
    this.arv = criarArvores();
    this.fendas = new Map(); // pixels das rachaduras grandes do vulcão, por tile (brilham pulsando)
    this.prepararSolo();
    this.iniciarFundo();
    this.especiais = this.acharEspeciais();
    this.placas = this.m.placas || [];
    this.murais = this.m.murais || [];
    this.muralNoTile = new Map(this.murais.map((m) => [m.y * this.m.largura + m.x, m]));
    this.bilhetes = new Map(); // nome do lugar → os bilhetes daquele mural (um de cada personagem, mais as respostas)
    this.pintor = this.finos.pintor = new Pintor(this);
  }

  // Liga cada desenho antigo ao nome do desenho fino dele (finos.js)
  darNomes() {
    const s = this.sprites;
    for (const n of ["casaNeve", "casaMusgo", "casaAreia", "casaPalha", "casaTelha", "casaBrasa", "casaCachoeira", "casaTrovao", "casaCristal", "poco", "pocoNeve", "pocoAreia", "bau", "castelo", "pararaios", "placa", "muralVazio", "muralCheio", "altar"]) s[n].fino = n;
    s.casa.fino = "cura-casa";
    for (const [n, spr] of Object.entries(s.curas)) spr.fino = "cura-" + n;
    s.cristais.forEach((spr, i) => { spr.fino = "cristal" + i; });
    s.menires.forEach((spr, i) => { spr.fino = "menir" + i; });
    ["pilar0", "pilar1", "estatua", "pilar3"].forEach((n, i) => { s.ruinasD[i].fino = n; });
  }
  // Desenha o fino no lugar do antigo (mesmo pé, mesmo meio). Devolve o que foi desenhado e onde, para animar os detalhes.
  // A primeira pessoa (capturando, ctx.antigo) continua com os antigos.
  colar(spr, X, Y, some = null) {
    const f = this.capturando || this.ctx.antigo ? null : this.finos.pegar(spr.fino);
    if (!f) { this.ctx.drawImage(spr, X * ESC, Y * ESC, spr.width * ESC, spr.height * ESC); return { o: spr, X, Y, alfa: 1 }; }
    const FX = X + Math.round((spr.width - f.width) * 1.5) / 3, FY = Y + spr.height - f.height;
    let alfa = 1;
    if (some) { // casas: ficam transparentes com alguém atrás
      this.alfas ??= new Map();
      const k = some.y * this.m.largura + some.x;
      if (!this.alfas.has(k)) this.alfas.set(k, {});
      alfa = this.transparencia(this.alfas.get(k), some.x, some.y, FX, FY, f, 0.42);
    }
    if (alfa < 1) this.ctx.globalAlpha = alfa;
    this.ctx.drawImage(f.img, Math.round(FX * ESC), Math.round(FY * ESC));
    if (alfa < 1) this.ctx.globalAlpha = 1;
    return { o: f, X: FX, Y: FY, alfa };
  }

  // Um mapa só com o chão, sem tela nem desenhos (usado pelo pintor-trabalho.js)
  static soChao(dadosMapa) {
    const m = Object.create(Mapa.prototype);
    m.m = dadosMapa;
    m.fendas = new Map();
    m.prepararSolo();
    m.iniciarFundo();
    return m;
  }

  posicionar(x, y, instantaneo = false) {
    if (x !== this.pos.x || y !== this.pos.y) {
      this.passos++;
      const anterior = this.tile(this.pos.x, this.pos.y);
      if (!instantaneo && (anterior === "D" || anterior === "N")) {
        this.pegadas.push({ x: this.pos.x, y: this.pos.y, dir: this.dir, tile: anterior, t: performance.now() / 1000 });
      }
    }
    this.pos = { x, y };
    if (instantaneo) this.vis = { x, y };
  }

  tile(x, y) {
    if (y < 0 || y >= this.m.altura || x < 0 || x >= this.m.largura) return "^";
    return this.m.linhas[y][x];
  }

  // Solo embaixo de cada tile. Árvores e montanhas herdam o solo dos vizinhos.
  prepararSolo() {
    const { largura: L, altura: A } = this.m;
    this.soloT = [];
    this.neveT = [];
    for (let y = 0; y < A; y++) {
      const linha = [], neve = [];
      for (let x = 0; x < L; x++) {
        const c = this.tile(x, y);
        neve.push(false);
        if (c === "=" && this.perto2(x, y, "ML")) { linha.push(LA); continue; } // ponte sobre o rio de lava
        if (c in SOLO) { linha.push(SOLO[c]); continue; }
        const conta = new Map();
        for (let r = 1; r <= 6 && !conta.size; r++) {
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              const v = SOLO[this.tile(x + dx, y + dy)];
              if (v === undefined || v === CA || v === AG || v === LA || v === FO || v === AF || v === RV) continue;
              conta.set(v, (conta.get(v) || 0) + 1);
            }
          }
        }
        let melhor = GR, max = 0;
        for (const s of [FL, NE, AR, CI, ES, DM, DS, TR, PL, PE, FG, DU, GR]) if ((conta.get(s) || 0) > max) { melhor = s; max = conta.get(s); }
        linha.push(melhor);
        neve[x] = conta.has(NE);
      }
      this.soloT.push(linha);
      this.neveT.push(neve);
    }
  }

  perto2(x, y, letras) { // alguma dessas letras a até 2 tiles
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (letras.includes(this.tile(x + dx, y + dy))) return true;
    return false;
  }

  soloEmVolta(x, y) { // chão em volta de uma poça de lava (cinza do vulcão ou chão demoníaco)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      const s = this.soloT[y + dy]?.[x + dx];
      if (s !== undefined && s !== LA && s !== AG && s !== FO && s !== CA) return s;
    }
    return CI;
  }

  // ---------- Chão em pedaços ----------
  // O mundo é grande demais para uma imagem só (o celular não aguenta), então o chão é
  // dividido em pedaços de 16x16 tiles. Cada pedaço é calculado e pintado na primeira vez
  // que aparece na tela (e os vizinhos vão sendo adiantados quando sobra tempo).
  iniciarFundo() {
    this.L = this.m.largura * P; this.A = this.m.altura * P;
    this.ncx = Math.ceil(this.L / CS); this.ncy = Math.ceil(this.A / CS);
    this.soloPedacos = new Array(this.ncx * this.ncy).fill(null); // qual solo em cada pixel
    this.pedacos = new Array(this.ncx * this.ncy).fill(null);     // a pintura pronta
    this.rachas = new Map();                                       // rachaduras do vulcão, por pedaço
    this.calcularRachaduras();
  }

  soloEm(X, Y) {
    X = Math.max(0, Math.min(this.L - 1, X | 0));
    Y = Math.max(0, Math.min(this.A - 1, Y | 0));
    const ci = ((Y / CS) | 0) * this.ncx + ((X / CS) | 0);
    const s = this.soloPedacos[ci];
    return s ? s[(Y % CS) * CS + (X % CS)] : this.soloDoPixel(X, Y); // pedaço ainda não pronto: calcula só este pixel
  }

  calcularSolo(ci) {
    const s = new Uint8Array(CS * CS);
    const X0 = (ci % this.ncx) * CS, Y0 = Math.floor(ci / this.ncx) * CS;
    for (let j = 0; j < CS && Y0 + j < this.A; j++) {
      for (let i = 0; i < CS && X0 + i < this.L; i++) s[j * CS + i] = this.soloDoPixel(X0 + i, Y0 + j);
    }
    this.soloPedacos[ci] = s;
    return s;
  }

  // Tile cercado só pelo mesmo chão: todos os pixels dele são desse solo (sem bordas para calcular). -1 se não for.
  soloLiso(tx, ty) {
    this.lisos ??= new Int8Array(this.m.largura * this.m.altura).fill(-2);
    const k = ty * this.m.largura + tx;
    if (this.lisos[k] !== -2) return this.lisos[k];
    const s = this.soloT[ty][tx];
    let liso = s !== LA && s !== CA && tx > 0 && ty > 0 && tx < this.m.largura - 1 && ty < this.m.altura - 1;
    for (let dy = -1; liso && dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (this.soloT[ty + dy][tx + dx] !== s || ".L=M".includes(this.tile(tx + dx, ty + dy))) { liso = false; break; }
    }
    return (this.lisos[k] = liso ? s : -1);
  }

  // Qual solo fica num pixel (com bordas onduladas entre terrenos)
  soloDoPixel(X, Y) {
    const liso = this.soloLiso(X >> 4, Y >> 4);
    if (liso >= 0) return liso;
    const larg = this.m.largura, alt = this.m.altura;
    const amostra = (wx, wy) => {
      const tx = Math.max(0, Math.min(larg - 1, Math.floor(wx / P)));
      const ty = Math.max(0, Math.min(alt - 1, Math.floor(wy / P)));
      return this.soloT[ty][tx];
    };
    const ehAgua = (x, y) => {
      x = Math.max(0, Math.min(larg - 1, x)); y = Math.max(0, Math.min(alt - 1, y));
      return ehAguaS(this.soloT[y][x]) ? 1 : 0;
    };
    let g = amostra(X + (ruido(X / 7, Y / 7, 1) - 0.5) * 7, Y + (ruido(X / 7, Y / 7, 2) - 0.5) * 7);
    const tx = X >> 4, ty = Y >> 4;
    // água: margem suave (interpolação entre tiles) + leve irregularidade
    const fx = (X + 0.5) / P - 0.5, fy = (Y + 0.5) / P - 0.5, ax = Math.floor(fx), ay = Math.floor(fy), a = fx - ax, b = fy - ay;
    const fracao = ehAgua(ax, ay) * (1 - a) * (1 - b) + ehAgua(ax + 1, ay) * a * (1 - b) + ehAgua(ax, ay + 1) * (1 - a) * b + ehAgua(ax + 1, ay + 1) * a * b;
    if (fracao + (ruido(X / 6, Y / 6, 3) - 0.5) * 0.4 > 0.5) g = g === AF || this.soloT[ty][tx] === AF ? AF : AG;
    else if (ehAguaS(g)) {
      g = GR;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const s = this.soloT[ty + dy]?.[tx + dx];
        if (s !== undefined && !ehAguaS(s)) { g = s; break; }
      }
    }
    if (this.tile(tx, ty) === "L") { // lava: poça arredondada dentro do próprio tile
      const u = (X & 15) - 7.5, v = (Y & 15) - 7.5;
      const raio = 6 + (ruido(X / 4, Y / 4, 5) - 0.5) * 3;
      g = u * u + v * v < raio * raio ? LA : this.soloEmVolta(tx, ty);
    } else if (g === LA && !"M=".includes(this.tile(tx, ty))) {
      const s0 = this.soloT[ty][tx];
      g = s0 === LA ? CI : s0 === AG ? CI : s0;
    }
    // trilha larga: a terra passa um pouco da beira (meio tile no total, só no desenho)
    if (!ehAguaS(g) && g !== LA && g !== CA && this.tile(tx, ty) !== "=") {
      let dist = 99;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (this.tile(tx + dx, ty + dy) !== ".") continue;
          const bx = (tx + dx) * P, by = (ty + dy) * P;
          const ex = Math.max(bx - X, 0, X - (bx + P - 1)), ey = Math.max(by - Y, 0, Y - (by + P - 1));
          dist = Math.min(dist, Math.hypot(ex, ey));
        }
      }
      if (dist < 3 + ruido(X / 5, Y / 5, 6) * 4) g = CA;
    }
    return g;
  }

  // Um pedaço pronto para desenhar (se ainda não existe, pinta na hora: só quando não há o pintor)
  pedaco(ci) {
    if (!this.pedacos[ci]) { const { w, h: hh, cores } = this.pintarPedaco(ci); this.guardarPedaco(ci, new ImageData(cores, w, hh)); }
    return this.pedacos[ci];
  }

  guardarPedaco(ci, img, solo = null) {
    if (solo) this.soloPedacos[ci] = solo;
    if (this.pedacos[ci]) return;
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    c.getContext("2d").putImageData(img, 0, 0);
    this.pedacos[ci] = c;
    this.prontos ??= new Set();
    this.prontos.add(ci);
    if (this.prontos.size <= GUARDADOS) return;
    const px = (this.vis.x * P) / CS - 0.5, py = (this.vis.y * P) / CS - 0.5; // joga fora o mais longe do jogador
    let longe = ci, maior = -1;
    for (const k of this.prontos) {
      const d = Math.hypot((k % this.ncx) - px, Math.floor(k / this.ncx) - py);
      if (d > maior) { maior = d; longe = k; }
    }
    this.pedacos[longe].width = 0; // devolve a memória já
    this.pedacos[longe] = null;
    this.prontos.delete(longe);
  }

  // Pinta os pixels de um pedaço do chão (cores, sombras, enfeites, pontes, ruínas e rachaduras)
  pintarPedaco(ci) {
    if (!this.soloPedacos[ci]) this.calcularSolo(ci);
    const X0 = (ci % this.ncx) * CS, Y0 = Math.floor(ci / this.ncx) * CS;
    const w = Math.min(CS, this.L - X0), hh = Math.min(CS, this.A - Y0);
    const em = (X, Y) => this.soloEm(X, Y);
    const mesmo = (a, b) => a === b || (ehAguaS(a) && ehAguaS(b));
    const prof = (X, Y, g) => { // distância (até 3) até a margem
      for (let k = 1; k <= 3; k++) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          if (!mesmo(em(X + dx * k, Y + dy * k), g)) return k;
        }
      }
      return 4;
    };
    const d = new Uint8ClampedArray(w * hh * 4);
    for (let j = 0; j < hh; j++) {
      for (let i = 0; i < w; i++) {
        const X = X0 + i, Y = Y0 + j;
        const g = em(X, Y);
        let c = this.corDoPixel(g, X, Y, em, prof);
        const fr = FORCA_RELEVO[g];
        if (fr) { // Parte 11: luz no relevo fininho do chão
          const k = Math.max(0.74, Math.min(1.24, 1 + (alturaSolo(g, X, Y) - alturaSolo(g, X - 1, Y - 1)) * fr));
          c = [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
        }
        const tx = X >> 4, ty = Y >> 4;
        const obj = this.tile(tx, ty);
        if (obj === "B") { // mata fechada, sempre na sombra; na beira a sombra some aos poucos, sem linha reta
          const mata = (i, j) => !this.dentro(tx + i, ty + j) || this.tile(tx + i, ty + j) === "B", fx = X - tx * P, fy = Y - ty * P;
          let d = 9;
          if (!mata(-1, 0)) d = Math.min(d, fx); if (!mata(1, 0)) d = Math.min(d, P - 1 - fx);
          if (!mata(0, -1)) d = Math.min(d, fy); if (!mata(0, 1)) d = Math.min(d, P - 1 - fy);
          const f = d >= 9 ? 1 : Math.max(0, Math.min(1, (d - 1) / 6 + (ruido(X / 4, Y / 4, 10) - 0.5) * 0.7));
          c = c.map((k) => k * (1 - f * (0.38 - ruido(X / 6, Y / 6, 9) * 0.15)));
        }
        const o = (j * w + i) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    const dentro = (X, Y) => X >= X0 && Y >= Y0 && X < X0 + w && Y < Y0 + hh;
    const pintar = (X, Y, cor, g) => {
      X = Math.round(X); Y = Math.round(Y);
      if (!dentro(X, Y) || (g !== undefined && em(X, Y) !== g)) return;
      const k = ((Y - Y0) * w + (X - X0)) * 4, c = typeof cor === "string" ? rgb(cor) : cor;
      d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2];
    };
    const escurecer = (X, Y) => { // sombra da ponte na água
      if (!dentro(X, Y)) return;
      const k = ((Y - Y0) * w + (X - X0)) * 4;
      d[k] *= 0.65; d[k + 1] *= 0.65; d[k + 2] *= 0.75;
    };
    // enfeites dos tiles do pedaço (e de um tile em volta, que podem passar da beira)
    const tx0 = Math.max(0, (X0 >> 4) - 1), tx1 = Math.min(this.m.largura - 1, ((X0 + w) >> 4) + 1);
    const ty0 = Math.max(0, (Y0 >> 4) - 1), ty1 = Math.min(this.m.altura - 1, ((Y0 + hh) >> 4) + 1);
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) this.decorar(x, y, pintar, escurecer);
    // sombra das árvores, mais escura perto do tronco
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      if (this.tile(x, y) !== "T") continue;
      for (let v = -5; v <= 5; v++) for (let u = -13; u <= 13; u++) {
        const X = x * P + 9 + u, Y = y * P + 14 + v, r = (u / 13) ** 2 + (v / 5) ** 2;
        if (r > 1 || !dentro(X, Y)) continue;
        const k = ((Y - Y0) * w + (X - X0)) * 4, q = r < 0.4 ? 0.64 : 0.8;
        d[k] *= q; d[k + 1] *= q; d[k + 2] *= q;
      }
    }
    const perto = (o, r) => o && o.x * P + r >= X0 && o.x * P - r < X0 + w && o.y * P + r >= Y0 && o.y * P - r < Y0 + hh;
    if (perto(this.m.ruinas, 5 * P)) this.pintarRuinas(pintar);
    if (perto(this.m.ossada, 3 * P)) this.pintarOssada(pintar);
    for (const [X, Y, miolo] of this.rachas.get(ci) || []) pintar(X, Y, miolo ? [122, 30, 10] : RACHA);
    return { w, h: hh, cores: d };
  }

  // Pedaços em volta da tela que ainda faltam, começando pelos que estão na frente de quem anda
  faltamEmVolta(i0, i1, j0, j1) {
    const [vx, vy] = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] }[this.dir] || [0, 0];
    const px = (this.vis.x * P) / CS - 0.5 + vx, py = (this.vis.y * P) / CS - 0.5 + vy, lista = [];
    for (let j = Math.max(0, j0); j <= Math.min(this.ncy - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(this.ncx - 1, i1); i++) {
        const ci = j * this.ncx + i;
        if (!this.pedacos[ci]) lista.push([Math.hypot(i - px, j - py), ci]);
      }
    }
    return lista.sort((a, b) => a[0] - b[0]).map((l) => l[1]);
  }

  // Um pedaço que o pintor ainda não terminou (raro: só ao aparecer de repente longe dali): cor lisa por um instante
  chaoProvisorio(i, j, camX, camY) {
    const ctx = this.ctx;
    for (let ty = j * 16; ty < (j + 1) * 16; ty++) for (let tx = i * 16; tx < (i + 1) * 16; tx++) {
      const X = tx * T - camX, Y = ty * T - camY;
      if (X <= -T || Y <= -T || X >= this.w || Y >= this.h || !this.dentro(tx, ty)) continue;
      const [r, g, b] = CORES[this.soloT[ty][tx]][1];
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(X, Y, T, T);
    }
  }

  // Durante a tela "Gerando o mundo": espera o chão em volta e o andar do personagem ficarem prontos
  async esperarChao(limite = 8000) {
    const ate = performance.now() + limite;
    await new Promise((ok) => setTimeout(ok, 60));
    while (this.pintor.vivo && (this.faltando !== 0 || this.pintor.pedidos.size || this.arvoresPorPerto().size || this.finos.fila.size) && performance.now() < ate) await new Promise((ok) => setTimeout(ok, 40));
  }

  // Pinta com antecedência um pedaço vizinho ainda não pintado, quando o navegador estiver folgado
  adiantarPedacos(i0, i1, j0, j1) {
    if (this.adiantando) return;
    for (let j = Math.max(0, j0); j <= Math.min(this.ncy - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(this.ncx - 1, i1); i++) {
        const ci = j * this.ncx + i;
        if (this.pedacos[ci]) continue;
        this.adiantando = true;
        const fazer = () => { this.pedaco(ci); this.adiantando = false; };
        if (window.requestIdleCallback) requestIdleCallback(fazer, { timeout: 400 }); else setTimeout(fazer, 30);
        return;
      }
    }
  }

  corDoPixel(g, X, Y, em, prof) {
    const p = CORES[g];
    const n = ruido(X / 9, Y / 9, 10 + g); // manchas grandes
    const r = h(X, Y, 20 + g);             // granulado
    const acima = em(X, Y - 1), abaixo = em(X, Y + 1);
    const gramado = (s) => s === GR || s === FL || s === ES || s === TR || s === PL;

    switch (g) {
      case TR: case PL: {
        if (!gramado(abaixo) && !ehAguaS(abaixo)) return LABIO[g];
        if (g === TR && r > 0.988) return rgb(h(X, Y, 6) < 0.5 ? "#a8ec70" : "#2a6a1a");
        if (g === PL && r > 0.993) return rgb("#8ad8f0"); // brilho elétrico na grama
        let i = n < 0.42 ? 1 : 2;
        if (r < 0.07) i = 0; else if (r > 0.95) i = 3;
        return p[i];
      }
      case AF: { // água funda: azul escuro, com reflexos compridos e lentos
        if (Math.sin(Y * 0.6 + ruido(X / 14, Y / 5, 50) * 9) > 0.96) return p[3];
        return n < 0.45 ? p[0] : n < 0.8 ? p[1] : p[2];
      }
      case PE: { // cascalho com pedras soltas
        if (r < 0.04) return p[0];
        if (r > 0.96) return p[3];
        const pedra = ruido(X / 2.5, Y / 2.5, 51);
        return pedra > 0.72 ? p[3] : pedra < 0.25 ? p[0] : n < 0.45 ? p[1] : p[2];
      }
      case FG: { // chão queimado com rachaduras alaranjadas
        const v = Math.abs(ruido(X / 9, Y / 9, 52) - 0.5);
        if (v < 0.014) return rgb(v < 0.006 ? "#ffb040" : "#e8601a");
        let i = n < 0.4 ? 1 : 2;
        if (r < 0.06) i = 0; else if (r > 0.96) i = 3;
        return p[i];
      }
      case DU: { // dunas: ondas de areia com sombra de um lado
        const onda = Math.sin((X * 0.18 + Y * 0.32) + ruido(X / 22, Y / 22, 53) * 8);
        if (onda > 0.9) return p[3];
        if (onda > 0.55) return p[2];
        if (onda < -0.75) return p[0];
        return r < 0.04 ? p[0] : p[1];
      }
      case RV: { // ravina: borda de pedra descendo para o escuro (no deserto, paredes de arenito)
        const k = prof(X, Y, RV);
        const areia = this.perto2(X >> 4, Y >> 4, "Dd");
        if (k === 1) return rgb(areia ? (r < 0.5 ? "#b88a4c" : "#a07440") : "#5a524a");
        if (k === 2) return rgb(areia ? (Math.sin(Y * 1.3) > 0.3 ? "#6e4a28" : "#5a3a20") : "#2e2824");
        return r < 0.03 ? p[3] : p[k === 3 ? 2 : 0];
      }
      case ES: {
        if (!gramado(abaixo) && abaixo !== AG) return LABIO[g];
        if (r > 0.994) return rgb("#c8fff6"); // pontinho de luz no chão
        let i = n < 0.42 ? 1 : 2;
        if (r < 0.07) i = 0; else if (r > 0.95) i = 3;
        return p[i];
      }
      case DM: {
        const v = Math.abs(ruido(X / 13, Y / 13, 45) - 0.5);
        if (v < 0.009 && ruido(X / 30, Y / 30, 49) > 0.45) return VEIO[ruido(X / 20, Y / 20, 46) > 0.65 ? 2 : 1];
        if (v < 0.016 && ruido(X / 30, Y / 30, 49) > 0.45) return VEIO[0];
        let i = n < 0.4 ? 1 : 2;
        if (r < 0.06) i = 0; else if (r > 0.97) i = 3;
        return p[i];
      }
      case DS: { // camadas de rocha avermelhada, como num cânion
        const camada = Math.sin(Y * 0.7 + ruido(X / 16, Y / 10, 47) * 6);
        if (camada > 0.93) return p[0];
        if (r < 0.05) return p[0];
        if (r > 0.97) return p[3];
        return camada > 0.4 ? p[1] : n < 0.4 ? p[2] : p[1];
      }
      case FO: { // trilha de brasas: chão queimado com rachaduras acesas
        const v = Math.abs(ruido(X / 7, Y / 7, 48) - 0.5);
        if (v < 0.02) return rgb(v < 0.008 ? "#ffb040" : "#e05a18");
        if (r > 0.992) return rgb("#ff8a2a");
        let i = n < 0.45 ? 1 : 2;
        if (r < 0.05) i = 0;
        return p[i];
      }
      case GR: case FL: {
        if (!gramado(abaixo) && abaixo !== AG) return LABIO[g];
        if (g === FL && r > 0.985) return FOLHAS[Math.floor(h(X, Y, 5) * 3)];
        let i = n < 0.42 ? 1 : 2;
        if (r < 0.07) i = 0; else if (r > 0.95) i = 3;
        return p[i];
      }
      case AR: {
        if (gramado(acima)) return p[0];
        const s = Math.sin(X * 0.45 + Y * 0.9 + ruido(X / 14, Y / 14, 40) * 7);
        if (s > 0.94) return p[0];
        if (s > 0.8) return p[1];
        if (s < -0.95) return p[3];
        if (r < 0.04) return p[1];
        return n < 0.3 ? p[1] : p[2];
      }
      case NE: {
        if (gramado(acima)) return p[0];
        if (ruido(X / 13, Y / 13, 41) > 0.88) return (X + Y) % 7 === 0 || r < 0.05 ? GELO[1] : GELO[0];
        let i = n < 0.25 ? 1 : n < 0.65 ? 2 : 3;
        if (r < 0.02) i = 1; else if (r > 0.985) i = 3;
        return p[i];
      }
      case CI: {
        if (Math.abs(ruido(X / 6, Y / 6, 42) - 0.5) < 0.025) return ruido(X / 18, Y / 18, 43) > 0.72 ? BRASA : RACHA;
        let i = n < 0.4 ? 1 : 2;
        if (r < 0.06) i = 0; else if (r > 0.96) i = 3;
        return p[i];
      }
      case CA: {
        if (this.m.espiritual && X >> 4 < this.m.espiritual.x1) { // caminho de pedra clara na Floresta Espiritual
          const q = PEDRA_ESP;
          if (gramado(acima)) return q[0];
          const laje = (X % 7 === 0) || ((Y + (Math.floor(X / 7) % 2) * 3) % 6 === 0);
          if (laje) return q[0];
          return r < 0.06 ? q[1] : r > 0.95 ? q[3] : n < 0.45 ? q[2] : q[1];
        }
        if (gramado(acima)) return p[0];
        let i = n < 0.45 ? 2 : 1;
        if (r < 0.06) i = 0; else if (r > 0.94) i = 3;
        return p[i];
      }
      case AG: {
        const k = prof(X, Y, AG);
        if (k === 1) return ESPUMA;
        if (k === 2) return RASO;
        if (k === 3) return p[2];
        if (Math.sin(Y * 1.1 + ruido(X / 8, Y / 3, 44) * 8) > 0.94) return p[2];
        return n < 0.5 ? p[1] : p[0];
      }
      case LA: {
        const k = prof(X, Y, LA);
        if (k === 1) return CROSTA;
        if (k === 2) return CROSTA2;
        if (r < 0.05) return p[0];
        return n < 0.35 ? p[1] : n < 0.7 ? p[2] : p[3];
      }
    }
    return [0, 0, 0];
  }

  decorar(x, y, pintar, escurecer) {
    const c = this.tile(x, y), g = this.soloT[y][x];
    const X0 = x * P, Y0 = y * P;
    const R = (i) => h(x, y, 50 + i);
    const lugar = (i, m = 2) => [X0 + m + Math.floor(R(i) * (P - 2 * m)), Y0 + m + Math.floor(R(i + 1) * (P - 2 * m))];

    switch (c) {
      case "G": {
        if (R(0) < 0.16) { // flor
          const [fx, fy] = lugar(1, 3);
          const petala = ["#ffd84a", "#fff6e8", "#ff8fb8", "#b99cff"][Math.floor(R(3) * 4)];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pintar(fx + dx, fy + dy, petala, g);
          pintar(fx, fy, petala === "#ffd84a" ? "#e8701a" : "#ffc83a", g);
        }
        if (R(4) < 0.06) { // pedrinha
          const [sx, sy] = lugar(5);
          pintar(sx, sy, "#b8b8b0", g); pintar(sx + 1, sy, "#8d8d86", g);
          pintar(sx, sy + 1, "#6e6e68", g); pintar(sx + 1, sy + 1, "#5e5e58", g);
        }
        break;
      }
      case "F": {
        if (R(0) < 0.09) { // cogumelo
          const [mx, my] = lugar(1, 3);
          pintar(mx - 1, my, "#d8342c", g); pintar(mx, my, "#ffffff", g); pintar(mx + 1, my, "#b0221c", g);
          pintar(mx, my - 1, "#e8453a", g);
          pintar(mx, my + 1, "#f1e3c8", g);
        }
        if (R(3) < 0.08) { // galho caído
          const [gx, gy] = lugar(4);
          for (let i = 0; i < 4; i++) pintar(gx + i, gy + (i === 3 ? -1 : 0), i % 2 ? "#5a3a1e" : "#7a5230", g);
        }
        break;
      }
      case "D": {
        if (R(0) < 0.3) { // pedrinha
          const [sx, sy] = lugar(1);
          pintar(sx, sy, "#a98654", g); pintar(sx + 1, sy, "#8a6a3c", g); pintar(sx, sy - 1, "#f6e2b0", g);
        }
        if (R(3) < 0.06) { // cacto pequeno
          const [cx, cy] = lugar(4, 4);
          for (let i = 0; i < 5; i++) { pintar(cx, cy + i, "#5aae4a", g); pintar(cx + 1, cy + i, "#2f7a32", g); }
          pintar(cx - 2, cy + 1, "#5aae4a", g); pintar(cx - 2, cy + 2, "#5aae4a", g); pintar(cx - 1, cy + 2, "#2f7a32", g);
          pintar(cx + 3, cy + 2, "#2f7a32", g); pintar(cx + 2, cy + 3, "#2f7a32", g);
          pintar(cx, cy + 5, "#c49d55", g); pintar(cx + 1, cy + 5, "#c49d55", g); pintar(cx + 2, cy + 5, "#d8b56a", g);
        }
        this.enfeitesDeAreia(x, y, R, lugar, pintar, g);
        break;
      }
      case "d": this.enfeitesDeAreia(x, y, R, lugar, pintar, g); break;
      case "N": {
        if (R(0) < 0.08) { // pedra com neve
          const [sx, sy] = lugar(1);
          pintar(sx, sy, "#ffffff", g); pintar(sx + 1, sy, "#ffffff", g); pintar(sx + 2, sy, "#e2eef6", g);
          pintar(sx, sy + 1, "#7d808c", g); pintar(sx + 1, sy + 1, "#5a5c68", g); pintar(sx + 2, sy + 1, "#5a5c68", g);
        }
        if (R(3) < 0.05) { // gravetos secos
          const [gx, gy] = lugar(4);
          pintar(gx, gy, "#6b4a2a", g); pintar(gx + 1, gy - 1, "#6b4a2a", g); pintar(gx - 1, gy - 1, "#6b4a2a", g);
          pintar(gx, gy + 1, "#6b4a2a", g);
        }
        break;
      }
      case "V": {
        if (this.ehFumarola(x, y)) { // buraco que solta vapor
          for (let dx = -3; dx <= 3; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
              const e = (dx / 3.4) ** 2 + (dy / 2.2) ** 2;
              if (e > 1) continue;
              pintar(X0 + 8 + dx, Y0 + 9 + dy, e > 0.55 ? (dy < 0 ? "#5a4136" : "#6e5246") : e > 0.25 ? "#1a100e" : "#0a0605");
            }
          }
          pintar(X0 + 7, Y0 + 9, "#7a2a10"); pintar(X0 + 9, Y0 + 10, "#7a2a10");
          break;
        }
        for (let i = 0; i < 2; i++) {
          if (R(i * 3) < 0.35) { // pedras de basalto
            const [sx, sy] = lugar(i * 3 + 1);
            pintar(sx, sy, "#6a5146", g); pintar(sx + 1, sy, "#2a1c19", g);
            pintar(sx, sy + 1, "#2a1c19", g); pintar(sx + 1, sy + 1, "#1e1411", g);
          }
        }
        if (R(7) < 0.25) { const [ex, ey] = lugar(8); pintar(ex, ey, "#ff8a2a", g); }
        break;
      }
      case ".": {
        for (let i = 0; i < 3; i++) {
          if (R(i * 3) < 0.55) {
            const [sx, sy] = lugar(i * 3 + 1, 1);
            pintar(sx, sy, "#d9c193", g); pintar(sx + 1, sy, "#8a6a3c", g);
          }
        }
        break;
      }
      case "E": {
        if (R(0) < 0.14) { // flor espiritual (brilha de leve)
          const [fx, fy] = lugar(1, 3);
          const petala = ["#9ef0ff", "#d8c8ff", "#ffffff"][Math.floor(R(3) * 3)];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pintar(fx + dx, fy + dy, petala, g);
          pintar(fx, fy, "#4ad8ff", g);
        }
        if (R(4) < 0.07) { // cogumelo azul
          const [mx, my] = lugar(5, 3);
          pintar(mx - 1, my, "#3a8ad8", g); pintar(mx, my, "#9ae0ff", g); pintar(mx + 1, my, "#2a6ab0", g);
          pintar(mx, my - 1, "#5ab0f0", g); pintar(mx, my + 1, "#d8e8f0", g);
        }
        break;
      }
      case "Q": {
        if (R(0) < 0.1) { // ossinhos
          const [ox, oy] = lugar(1);
          pintar(ox, oy, "#d8ccb4", g); pintar(ox + 1, oy, "#b8ac94", g); pintar(ox + 2, oy, "#d8ccb4", g);
          pintar(ox - 1, oy - 1, "#d8ccb4", g); pintar(ox + 3, oy + 1, "#d8ccb4", g);
        }
        if (R(3) < 0.04) { // caveirinha
          const [cx, cy] = lugar(4, 3);
          for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [1, 2]]) pintar(cx + dx, cy + dy, "#e8dcc4", g);
          pintar(cx, cy + 1, "#000", g); pintar(cx + 2, cy + 1, "#000", g); pintar(cx + 1, cy + 1, "#c8bca4", g);
        }
        if (R(6) < 0.3) { const [ex, ey] = lugar(7); pintar(ex, ey, "#ff4a1a", g); }
        break;
      }
      case "J": {
        for (let i = 0; i < 2; i++) {
          if (R(i * 3) < 0.3) {
            const [sx, sy] = lugar(i * 3 + 1);
            pintar(sx, sy, "#b8684c", g); pintar(sx + 1, sy, "#5e2618", g); pintar(sx, sy + 1, "#3a160e", g);
          }
        }
        if (R(8) < 0.03) { const [ox, oy] = lugar(9); pintar(ox, oy, "#d8ccb4", g); pintar(ox + 1, oy + 1, "#d8ccb4", g); }
        break;
      }
      case "O": {
        if (R(0) < 0.12) { // flor tropical
          const [fx, fy] = lugar(1, 3);
          const petala = ["#ff3a4a", "#ff8a1a", "#ff5ab8", "#fff04a"][Math.floor(R(3) * 4)];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) pintar(fx + dx, fy + dy, petala, g);
          pintar(fx, fy, "#fff6c8", g);
        }
        if (R(4) < 0.12) { // samambaia
          const [sx, sy] = lugar(5, 3);
          for (let i = 0; i < 4; i++) { pintar(sx - i, sy - i, "#2a8a24", g); pintar(sx + i, sy - i, "#2a8a24", g); }
          pintar(sx, sy, "#1c6418", g);
        }
        break;
      }
      case "I": {
        if (R(0) < 0.1) { const [sx, sy] = lugar(1); pintar(sx, sy, "#5a6a70", g); pintar(sx + 1, sy, "#2a3436", g); pintar(sx, sy - 1, "#9ad8e8", g); }
        if (R(3) < 0.05) { // marca de raio queimada no chão
          const [bx, by] = lugar(4, 4);
          for (let i = 0; i < 5; i++) { pintar(bx + i, by + (i % 2), "#141a18", g); pintar(bx + 2, by - 2 + i, "#141a18", g); }
        }
        break;
      }
      case "P": {
        for (let i = 0; i < 2; i++) {
          if (R(i * 3) < 0.4) { const [sx, sy] = lugar(i * 3 + 1); pintar(sx, sy, "#c8beb0", g); pintar(sx + 1, sy, "#5c554e", g); pintar(sx, sy + 1, "#4a443e", g); }
        }
        if (R(7) < 0.12) { // lasquinha de cristal
          const [cx, cy] = lugar(8, 3);
          const cor = ["#7af0ff", "#c88aff", "#ff9ad8"][Math.floor(R(9) * 3)];
          pintar(cx, cy, cor, g); pintar(cx, cy - 1, "#ffffff", g); pintar(cx + 1, cy, cor, g);
        }
        break;
      }
      case "K": {
        if (R(0) < 0.3) { const [ex, ey] = lugar(1); pintar(ex, ey, "#ff7a1a", g); }
        if (R(3) < 0.15) { const [cx, cy] = lugar(4); pintar(cx, cy, "#2a1008", g); pintar(cx + 1, cy, "#1a0804", g); pintar(cx, cy + 1, "#3e180c", g); }
        break;
      }
      case "=": this.pintarPonte(x, y, pintar, escurecer); break;
      case "H": { // tapete na porta do centro de cura
        for (let u = 5; u <= 10; u++) {
          pintar(X0 + u, Y0 + 12, "#8a2a2a"); pintar(X0 + u, Y0 + 14, "#8a2a2a");
          pintar(X0 + u, Y0 + 13, u === 5 || u === 10 ? "#8a2a2a" : "#d84a4a");
        }
        break;
      }
    }
  }

  // Rachaduras grandes no chão do vulcão: linhas em zigue-zague, com galhos, mostrando que o
  // chão pode abrir. O brilho de lava lá dentro pulsa (ver animarChao).
  // Parte 13: ossinhos, arbustos secos, rastros de bicho e pedras meio enterradas na areia
  enfeitesDeAreia(x, y, R, lugar, pintar, g) {
    if (R(5) < 0.035) { // ossinhos de um bicho pequeno
      const [bx, by] = lugar(5, 2);
      pintar(bx, by, "#efe4c8", g); pintar(bx + 1, by, "#efe4c8", g); pintar(bx + 2, by, "#efe4c8", g); pintar(bx + 1, by + 1, "#b8a47e", g);
      pintar(bx + 4, by + 1, "#efe4c8", g); pintar(bx + 5, by + 1, "#efe4c8", g); pintar(bx + 4, by + 2, "#b8a47e", g);
    }
    if (R(6) < 0.06) { // arbusto seco
      const [sx, sy] = lugar(4, 3);
      for (const [dx, dy] of [[0, 0], [1, -1], [2, -2], [-1, -1], [-2, -2], [1, -3], [-1, -3], [0, -2], [3, -1]]) pintar(sx + dx, sy + dy, (dx + dy) % 2 ? "#8a6a3a" : "#a8844a", g);
      pintar(sx, sy + 1, "#b08a50", g);
    }
    if (R(7) < 0.05) { // rastro de lagarto atravessando
      const [rx, ry] = lugar(10, 2);
      for (let i = 0; i < 10; i += 2) { pintar(rx + i, ry + (i % 4 ? 1 : -1), "#b8945a", g); pintar(rx + i + 1, ry, "#c9a666", g); }
    }
    if (R(8) < 0.04) { // pedra meio enterrada
      const [px2, py2] = lugar(3, 2);
      pintar(px2, py2, "#9a7a4a", g); pintar(px2 + 1, py2, "#b8955e", g); pintar(px2 + 2, py2, "#8a6a3a", g);
      pintar(px2 + 1, py2 - 1, "#d4b47a", g); pintar(px2, py2 + 1, "#e8cc90", g); pintar(px2 + 2, py2 + 1, "#e8cc90", g);
    }
  }

  calcularRachaduras() {
    const larg = this.m.largura;
    const marcar = (X, Y, miolo) => {
      X = Math.round(X); Y = Math.round(Y);
      if (X < 0 || Y < 0 || X >= this.L || Y >= this.A || this.soloEm(X, Y) !== CI) return false;
      const ci = ((Y / CS) | 0) * this.ncx + ((X / CS) | 0);
      if (!this.rachas.has(ci)) this.rachas.set(ci, []);
      this.rachas.get(ci).push([X, Y, miolo]);
      if (miolo) {
        const kt = (Y >> 4) * larg + (X >> 4);
        if (!this.fendas.has(kt)) this.fendas.set(kt, []);
        this.fendas.get(kt).push(X, Y);
      }
      return true;
    };
    const fenda = (X, Y, ang, comp, grossa, s) => {
      for (let i = 0; i < comp; i++) {
        if (i % 3 === 0) ang += (h(i, s, 160) - 0.5) * 1.4; // muda de direção aos trancos
        X += Math.cos(ang); Y += Math.sin(ang);
        if (!marcar(X, Y, true)) return;
        // borda escura dos dois lados
        marcar(X - Math.sin(ang), Y + Math.cos(ang), false);
        if (grossa && i < comp * 0.6) marcar(X + Math.sin(ang), Y - Math.cos(ang), true);
        else marcar(X + Math.sin(ang), Y - Math.cos(ang), false);
        if (i > 3 && h(i, s, 161) < 0.07) fenda(X, Y, ang + (h(i, s, 162) < 0.5 ? 0.9 : -0.9), Math.floor(comp * 0.4), false, s + i);
      }
    };
    for (let y = 0; y < this.m.altura; y++) {
      for (let x = 0; x < larg; x++) {
        if (this.tile(x, y) !== "V" || h(x, y, 163) > 0.07) continue;
        const X = x * P + 8, Y = y * P + 8, ang = h(x, y, 164) * Math.PI * 2, s = x * 131 + y;
        const comp = 14 + Math.floor(h(x, y, 165) * 18);
        fenda(X, Y, ang, comp, true, s);
        fenda(X, Y, ang + Math.PI, Math.floor(comp * 0.7), true, s + 7);
      }
    }
  }

  // Chão de lajes antigas em volta das ruínas, meio tomado pelo mato
  pintarRuinas(pintar) {
    const r = this.m.ruinas;
    if (!r) return;
    const cx = r.x * P + 8, cy = r.y * P + 8, raio = 4 * P;
    for (let Y = cy - raio; Y <= cy + raio; Y++) {
      for (let X = cx - raio; X <= cx + raio; X++) {
        const d = Math.hypot(X - cx, Y - cy) / raio;
        if (d > 1 || ruido(X / 5, Y / 5, 150) < 0.3 + d * 0.35) continue;
        const s = this.soloEm(X, Y);
        if (s !== GR && s !== FL) continue;
        const u = ((X - cx) % 6 + 6) % 6, v = ((Y - cy) % 5 + 5) % 5;
        let cor = u === 0 || v === 0 ? "#4e5a3e" : h(X, Y, 151) < 0.15 ? "#7a776f" : (u + v) % 7 === 0 ? "#9c998f" : "#8d8a82";
        if ((u === 0 || v === 0) && h(X, Y, 152) < 0.5) cor = s === FL ? "#2b5a30" : "#4d9c41";
        pintar(X, Y, cor);
      }
    }
  }

  // Easter egg do Desfiladeiro: a ossada de uma criatura gigante num beco sem saída
  pintarOssada(pintar) {
    const o = this.m.ossada;
    if (!o) return;
    const cx = o.x * P + 8, cy = o.y * P + 8, osso = "#e0d4bc", sombra = "#9a8c74";
    for (let i = -20; i <= 20; i++) { // espinha
      pintar(cx + i, cy + Math.round(Math.sin(i / 7) * 2), osso);
      if (i % 4 === 0) pintar(cx + i, cy + Math.round(Math.sin(i / 7) * 2) + 1, sombra);
    }
    for (let k = -3; k <= 3; k++) { // costelas
      const bx = cx + k * 4;
      for (let j = 1; j <= 7 - Math.abs(k); j++) {
        pintar(bx + Math.round(j * 0.3), cy - j - 1, osso); pintar(bx + Math.round(j * 0.3), cy + j + 1, osso);
      }
    }
    // crânio com chifres
    for (let dy = -4; dy <= 4; dy++) for (let dx = 0; dx <= 8; dx++) {
      if ((dx - 4) ** 2 / 20 + dy * dy / 16 <= 1) pintar(cx + 22 + dx, cy + dy, (dx + dy) % 5 === 0 ? sombra : osso);
    }
    pintar(cx + 25, cy - 1, "#000"); pintar(cx + 26, cy - 1, "#000"); pintar(cx + 25, cy + 2, "#000"); pintar(cx + 26, cy + 2, "#000");
    for (let i = 0; i < 6; i++) { pintar(cx + 24 - i, cy - 5 - i, osso); pintar(cx + 24 - i, cy + 5 + i, osso); }
  }

  pintarPonte(x, y, pintar, escurecer) {
    const liquido = (c) => c === "~" || c === "M";
    const vertical = !liquido(this.tile(x, y - 1)) && !liquido(this.tile(x, y + 1));
    const pedra = this.soloT[y][x] === LA; // a ponte do Reino é de pedra escura (madeira queimaria)
    const CP = pedra ? { a: "#1a1012", b: "#5a4a50", c: "#2a1e22", d: "#3a2a30", e: "#6e5c62", f: "#4a3a40", g: "#54444a" }
      : { a: "#4e2e15", b: "#a8743a", c: "#6b4420", d: "#5a3518", e: "#c08a4c", f: "#8a5a2b", g: "#a06a34" };
    const ext = (dir) => (this.tile(x + (vertical ? 0 : dir), y + (vertical ? dir : 0)) === "=" ? 0 : 7);
    const ini = -ext(-1), fim = P - 1 + ext(1);
    // ponte larga (2 tiles): do lado em que encosta na outra metade não tem corrimão, as tábuas continuam
    const vizinha = (d) => this.tile(x + (vertical ? d : 0), y + (vertical ? 0 : d)) === "=";
    const antes = vizinha(-1), depois = vizinha(1);
    for (let a = ini; a <= fim; a++) {      // ao longo da ponte
      for (let b = antes ? 0 : 1; b <= (depois ? 15 : 14); b++) { // atravessando a ponte
        const [X, Y] = vertical ? [x * P + b, y * P + a] : [x * P + a, y * P + b];
        const fora = a < 0 || a >= P;
        if (fora && !ehAguaS(this.soloEm(X, Y)) && this.soloEm(X, Y) !== LA) continue;
        let cor;
        const borda = (b <= 2 && !antes) || (b >= 13 && !depois);
        const poste = borda && (((a % 8) + 8) % 8 === 1 || ((a % 8) + 8) % 8 === 2);
        if ((b === 1 && !antes) || (b === 14 && !depois)) {
          if (!poste) { // sombra da ponte na água
            if (b === 14 && (this.soloEm(X, Y) === AG || this.soloEm(X, Y) === LA)) escurecer(X, Y);
            continue;
          }
          cor = CP.a;
        } else if (poste) cor = ((a % 8) + 8) % 8 === 1 ? CP.b : CP.a;
        else if ((b === 2 && !antes) || (b === 13 && !depois)) cor = CP.c;
        else if (((a % 4) + 4) % 4 === 3) cor = CP.d;
        else if (((a % 4) + 4) % 4 === 0) cor = CP.e;
        else cor = h(X, Y, 60) < 0.12 ? CP.f : CP.g;
        pintar(X, Y, cor);
      }
    }
  }

  // ---------- Desenho a cada quadro ----------
  desenhar(dt, t) {
    // anda em linha reta até o tile de destino (na diagonal o passo é mais comprido)
    const vel = 7 * Math.max(0, dt); // tiles por segundo (era 8: mais calmo e fácil de controlar)
    const dx = this.pos.x - this.vis.x, dy = this.pos.y - this.vis.y, d = Math.hypot(dx, dy);
    if (d <= vel) this.vis = { x: this.pos.x, y: this.pos.y };
    else if (d > 1e-6) { this.vis.x += (dx / d) * vel; this.vis.y += (dy / d) * vel; }
    const larguraPx = this.m.largura * T, alturaPx = this.m.altura * T;
    const cx = Math.max(0, Math.min(larguraPx - this.w, this.vis.x * T + T / 2 - this.w / 2));
    const cy = Math.max(0, Math.min(alturaPx - this.h, this.vis.y * T + T / 2 - this.h / 2));
    // câmera alinhada à grade de pixels da arte → tudo fica nítido
    const camX = Math.round(cx / ESC) * ESC, camY = Math.round(cy / ESC) * ESC;

    this.cam = { x: camX / ESC, y: camY / ESC, w: this.w / ESC, h: this.h / ESC }; // em pixels de arte
    this.ambiente?.atualizar(dt, t);

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const ax = camX / ESC, ay = camY / ESC;
    const i0 = Math.floor(ax / CS), i1 = Math.floor((ax + this.w / ESC - 1) / CS);
    const j0 = Math.floor(ay / CS), j1 = Math.floor((ay + this.h / ESC - 1) / CS);
    const naTela = []; // pedaços visíveis que ainda faltam
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (i < 0 || j < 0 || i >= this.ncx || j >= this.ncy) continue;
        const ci = j * this.ncx + i;
        if (!this.pedacos[ci] && this.pintor.vivo) { naTela.push(ci); this.chaoProvisorio(i, j, camX, camY); continue; }
        const pc = this.pedaco(ci);
        ctx.drawImage(pc, i * CS * ESC - camX, j * CS * ESC - camY, pc.width * ESC, pc.height * ESC);
      }
    }
    if (this.pintor.vivo) {
      const emVolta = this.faltamEmVolta(i0 - 1, i1 + 1, j0 - 1, j1 + 1);
      this.faltando = emVolta.length;
      this.pintor.passar(naTela, emVolta);
    } else this.adiantarPedacos(i0 - 1, i1 + 1, j0 - 1, j1 + 1);

    ctx.save();
    ctx.translate(-camX, -camY);
    const x0 = Math.floor(camX / T) - 1, x1 = x0 + Math.ceil(this.w / T) + 2;
    const y0 = Math.floor(camY / T) - 1, y1 = y0 + Math.ceil(this.h / T) + 2;

    this.desenharGrama(x0, x1, y0, y1, camX, t);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) this.animarChao(this.tile(x, y), x, y, t);
    }
    this.desenharPegadas(t);
    this.ambiente?.desenharChao(t);
    this.ambiente?.desenharSombras();

    // Objetos altos, linha por linha: o que está mais ao sul fica na frente
    const linhaJogador = Math.ceil(this.vis.y - 0.01);
    // No centro de cura o personagem "entra pela porta": a casa fica na frente dele.
    const entrando = this.tile(this.pos.x, this.pos.y) === "H";
    this.quemEstaAtras(dt);
    for (let y = y0; y <= y1 + 7; y++) { // as árvores são altas: a copa aparece antes do tronco entrar na tela
      if (y === linhaJogador && entrando) this.desenharJogador(t);
      for (let x = x0 - 3; x <= x1 + 3; x++) {
        const c = this.tile(x, y);
        if ((y > y1 && !"TBAChHiWcU".includes(c)) || (y > y1 + 3 && c !== "A" && c !== "C")) continue;
        this.desenharObjeto(c, x, y);
      }
      if (y === linhaJogador && !entrando) this.desenharJogador(t);
      if (y <= y1 + 1) this.ambiente?.desenharLinha(y, t);
    }
    this.ambiente?.desenharAr(t);
    this.desenharPlacas();
    this.desenharBilhete();
    ctx.restore();
    this.ambiente?.desenharTom();
    this.desenharNoite(camX, camY);
  }

  // Beta 4.0 · Parte 2: dia e noite também na visão de cima (escuro em volta, mais claro perto do Yanjiro)
  desenharNoite(camX, camY) {
    const L = luz(), ctx = this.ctx;
    if (L.crepusculo > 0.02) {
      ctx.fillStyle = `rgba(255,120,50,${(0.12 * L.crepusculo * (1 - L.noite * 0.5)).toFixed(3)})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    if (L.noite < 0.02) return;
    const jx = this.vis.x * T + T / 2 - camX, jy = this.vis.y * T + T / 2 - camY;
    const gr = ctx.createRadialGradient(jx, jy, 40, jx, jy, 340);
    gr.addColorStop(0, `rgba(8,12,40,${(0.2 * L.noite).toFixed(3)})`);
    gr.addColorStop(1, `rgba(8,12,40,${(0.58 * L.noite).toFixed(3)})`);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  // Beta 4.0: na primeira pessoa o mapa não desenha nada, só mantém o mundo vivo em volta do Yanjiro
  // (x, y = posição livre dele, em tiles; a câmera "de cima" fica maior para os bichos nascerem mais longe)
  atualizarPrimeiraPessoa(dt, t, x, y) {
    this.vis = { x: x - 0.5, y: y - 13 / 16 };
    const lado = 32 * P;
    this.cam = { x: x * P - lado / 2, y: y * P - lado / 2, w: lado, h: lado };
    this.ambiente?.atualizar(dt, t);
  }

  // Quando o jogador chega perto de uma placa, mostra para onde vai cada caminho
  desenharPlacas() {
    const SETA = { norte: "↑", sul: "↓", leste: "→", oeste: "←" };
    const ctx = this.ctx;
    for (const p of this.placas) {
      const dist = Math.hypot(this.vis.x - p.x, this.vis.y - p.y);
      if (dist > 2.6) continue;
      ctx.globalAlpha = Math.min(1, (2.6 - dist) * 2);
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "left";
      ctx.save(); this.letraMaior(ctx, (p.x * P + 8) * ESC, p.y * P * ESC - 18);
      const linhas = p.setas.map((s) => `${SETA[s.dir]} ${s.nome}`);
      const larg = Math.max(...linhas.map((l) => ctx.measureText(l).width)) + 16, alt = linhas.length * 18 + 10;
      const X = (p.x * P + 8) * ESC - larg / 2, Y = p.y * P * ESC - alt - 18;
      ctx.fillStyle = "rgba(58,34,16,.92)"; ctx.fillRect(X, Y, larg, alt);
      ctx.strokeStyle = "#c08a4c"; ctx.lineWidth = 3; ctx.strokeRect(X + 1.5, Y + 1.5, larg - 3, alt - 3);
      ctx.fillStyle = "#f4e2c0";
      linhas.forEach((l, i) => ctx.fillText(l, X + 8, Y + 22 + i * 18));
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  letraMaior(ctx, x, y) { if (aj.letra > 1) { ctx.translate(x, y); ctx.scale(aj.letra, aj.letra); ctx.translate(-x, -y); } } // balões seguem o tamanho das letras
  // ---------- murais: o bilhete que o jogador deixou em cada região ----------
  porBilhetes(notas) { this.bilhetes = new Map(); for (const n of notas) if (n.lugar) this.bilhetes.set(n.lugar, [...(this.bilhetes.get(n.lugar) || []), n]); this.finos.pegar("muralCheio"); this.finos.pegar("muralVazio"); }
  muralPerto(pos) { return this.murais.find((m) => Math.max(Math.abs(m.x - pos.x), Math.abs(m.y - pos.y)) <= 1); }
  linhasDoBilhete(m, larg = 30) { // o título e o começo do texto, quebrados para caber no balão
    const n = this.bilhetes.get(m.lugar)?.[0];
    if (!n) return null;
    if (n.linhas) return n.linhas;
    const l = [""];
    for (let p of n.texto.split(/\s+/)) while (p) { const c = p.slice(0, larg); p = p.slice(larg); if (l.at(-1) && l.at(-1).length + 1 + c.length > larg) l.push(c); else l[l.length - 1] += (l.at(-1) ? " " : "") + c; }
    return (n.linhas = [n.titulo.length > larg ? n.titulo.slice(0, larg - 1) + "…" : n.titulo, ...l.slice(0, 4).map((x, i) => (i === 3 && l.length > 4 ? x.slice(0, larg - 1) + "…" : x)).filter(Boolean), ...(nomeDe(n.autor) ? [`— ${nomeDe(n.autor)}`] : [])]);
  }
  desenharBilhete() {
    const ctx = this.ctx;
    for (const m of this.murais) {
      const dist = Math.hypot(this.vis.x - m.x, this.vis.y - m.y);
      if (dist > 2.6) continue;
      this.balaoDoMural(ctx, m, (m.x * P + 8) * ESC, m.y * P * ESC - 40, Math.min(1, (2.6 - dist) * 2), this.muralPerto(this.pos) === m);
    }
  }
  balaoDoMural(ctx, m, meio, base, alfa, perto) { // também usado na primeira pessoa
    const todos = this.bilhetes.get(m.lugar) || [], mais = todos.length - 1, meu = todos.some((n) => !("responde" in n) && (!n.autor || n.autor === this.heroi));
    const papel = this.linhasDoBilhete(m), linhas = papel ? (mais > 0 ? [...papel, `+ ${mais} ${mais > 1 ? "respostas" : "resposta"}`] : papel) : [`Mural: ${m.lugar}`], dica = perto ? (papel ? `${this.teclaL ?? "L"} · ler   ${this.teclaE ?? "E"} · ${meu ? "mudar" : "responder"}` : `${this.teclaE ?? "E"} · deixar um bilhete`) : null;
    ctx.save(); this.letraMaior(ctx, meio, base); ctx.globalAlpha = alfa; ctx.textAlign = "left";
    const fonte = (i) => (i ? "14px" : "bold 15px") + ' Georgia, "Noto Serif", serif';
    const larg = Math.max(...linhas.map((l, i) => { ctx.font = fonte(i); return ctx.measureText(l).width; }), dica ? dica.length * 7.3 : 0) + 24, alt = linhas.length * 19 + (dica ? 20 : 0) + 14, X = Math.round(meio - larg / 2), Y = Math.round(base - alt);
    ctx.fillStyle = "rgba(30,16,8,.35)"; ctx.fillRect(X + 4, Y + 5, larg, alt);
    ctx.fillStyle = "#fbf2d8"; ctx.fillRect(X, Y, larg, alt); ctx.strokeStyle = "#a0703c"; ctx.lineWidth = 2; ctx.strokeRect(X + 1, Y + 1, larg - 2, alt - 2);
    ctx.fillStyle = "#c8323a"; ctx.beginPath(); ctx.arc(meio, Y + 2, 5, 0, 7); ctx.fill(); ctx.fillStyle = "#ff9a94"; ctx.fillRect(meio - 2, Y - 1, 2, 2); // tachinha
    linhas.forEach((l, i) => { ctx.font = fonte(i); ctx.fillStyle = i ? "#4a3626" : "#7a3b2e"; ctx.fillText(l, X + 12, Y + 22 + i * 19); });
    if (dica) { ctx.font = "bold 12px monospace"; ctx.fillStyle = "#2f6a8a"; ctx.fillText(dica, X + 12, Y + alt - 9); }
    ctx.restore();
  }

  px(X, Y, w = 1, hh = 1) {
    this.ctx.fillRect(X * ESC, Y * ESC, w * ESC, hh * ESC);
  }

  // Tufos de grama balançando com o vento: cada fileira de tiles é uma imagem presa ao mundo, refeita umas 10 vezes
  // por segundo (o vento muda devagar), poucas fileiras por quadro. Assim o resto dos quadros só cola as imagens.
  desenharGrama(x0, x1, y0, y1, camX, t) {
    this.fileiras ??= new Map();
    const larg = (x1 - x0 + 5) * T;
    let vez = 3;
    for (const y of this.fileiras.keys()) if (y < y0 || y > y1) { (this.livres ??= []).push(this.fileiras.get(y).cv); this.fileiras.delete(y); }
    this.vezGrama = ((this.vezGrama || 0) + 3) % (y1 - y0 + 1);
    for (let k = 0; k <= y1 - y0; k++) {
      const y = y0 + ((k + this.vezGrama) % (y1 - y0 + 1));
      let f = this.fileiras.get(y);
      if (!f) this.fileiras.set(y, f = { cv: this.livres?.pop() || document.createElement("canvas"), t: -9, X: 1e9, tem: false });
      const fora = camX < f.X || camX + this.w > f.X + f.cv.width || f.cv.width !== larg;
      if (fora || ((t < f.t || t - f.t > qual().grama) && vez > 0)) { vez--; this.pintarFileira(f, x0 - 2, y, larg, t); }
      if (f.tem) this.ctx.drawImage(f.cv, f.X, y * T);
    }
  }
  pintarFileira(f, xa, y, larg, t) {
    if (f.cv.width !== larg || f.cv.height !== T) { f.cv.width = larg; f.cv.height = T; }
    const q = f.cv.getContext("2d");
    if (f.tem !== false || f.X === 1e9) q.clearRect(0, 0, larg, T);
    f.X = xa * T; f.t = t; f.tem = false;
    for (let x = xa; x < xa + larg / T; x++) {
      const c = this.tile(x, y);
      if (c !== "G" && c !== "F" && c !== "O") continue;
      const solo = SOLO[c];
      for (const [bx, by, alto] of this.tufosDe(x, y, solo)) {
        const vento = Math.sin(t * 1.8 - (bx + by * 0.5) * 0.06) > 0.55 ? 1 : 0;
        q.drawImage(this.tufoPronto(solo, TUFO[solo], vento, alto), (bx - 1) * ESC - f.X, (by - 2 - y * P) * ESC);
        f.tem = true;
      }
    }
  }

  // O desenho de um tufo (4x3 pixels de arte), já ampliado: um carimbo só em vez de cinco retângulos
  tufoPronto(g, cores, vento, alto) {
    this.carimbos ??= [];
    const k = g * 4 + vento * 2 + (alto ? 1 : 0);
    if (this.carimbos[k]) return this.carimbos[k];
    const c = document.createElement("canvas"), q = c.getContext("2d");
    c.width = 4 * ESC; c.height = 3 * ESC;
    const p = (cor, x, y, w = 1) => { q.fillStyle = cor; q.fillRect(x * ESC, y * ESC, w * ESC, ESC); };
    p(cores[0], 0, 2, 3); p(cores[1], vento, 1); p(cores[1], 2 + vento, 1); p(cores[2], 1 + vento, 1);
    if (alto) p(cores[2], 1 + vento, 0);
    return (this.carimbos[k] = c);
  }

  // Onde ficam os tufos de grama de um tile (sempre os mesmos: a conta é feita uma vez só)
  tufosDe(x, y, g) {
    this.tufos ??= new Map();
    const k = y * this.m.largura + x;
    let lista = this.tufos.get(k);
    if (lista) return lista;
    lista = [];
    for (let i = 0; i < 3; i++) {
      if (h(x, y, 70 + i) < (i === 0 ? 0 : 0.45)) continue;
      const bx = x * P + 2 + Math.floor(h(x, y, 73 + i) * 12), by = y * P + 3 + Math.floor(h(x, y, 76 + i) * 12);
      if (this.soloEm(bx, by) === g && this.soloEm(bx, by + 1) === g) lista.push([bx, by, h(x, y, 79 + i) < 0.4]);
    }
    if (this.tufos.size > 6000) this.tufos.clear();
    this.tufos.set(k, lista);
    return lista;
  }

  dentro(x, y) {
    return x >= 0 && y >= 0 && x < this.m.largura && y < this.m.altura;
  }

  animarChao(c, x, y, t) {
    if (!this.dentro(x, y)) return;
    const ctx = this.ctx, X0 = x * P, Y0 = y * P;
    const fenda = this.fendas.get(y * this.m.largura + x);
    if (fenda) { // rachadura respirando: o brilho de lava por baixo vai e volta
      for (let i = 0; i < fenda.length; i += 2) {
        const a = 0.7 * Math.max(0, Math.sin(t * 1.2 - (fenda[i] + fenda[i + 1]) * 0.04)) ** 2;
        if (a < 0.03) continue;
        ctx.fillStyle = `rgba(255,${120 + Math.round(a * 80)},40,${a.toFixed(2)})`;
        this.px(fenda[i], fenda[i + 1]);
      }
    }
    switch (c) {
      case "Y": { // cachoeira: faixas de água caindo, com espuma embaixo
        const cima = this.tile(x, y - 1) !== "Y";
        for (let i = 0; i < 16; i += 2) {
          const fase = (t * 2.4 + h(x, i, 300)) % 1, by = Y0 + Math.floor(fase * 16);
          ctx.fillStyle = i % 4 ? "rgba(220,240,255,.85)" : "rgba(150,200,250,.7)";
          this.px(X0 + i + (cima ? 0 : 0), by, 1, 4 + (i % 3));
        }
        ctx.fillStyle = "rgba(240,250,255,.55)";
        this.px(X0, Y0 + Math.floor((t * 40) % 16), 16, 1);
        if (this.tile(x, y + 1) !== "Y") { // espuma e névoa na base
          for (let i = 0; i < 6; i++) {
            const f = (t * 1.6 + i / 6) % 1;
            ctx.fillStyle = `rgba(255,255,255,${(0.7 * (1 - f)).toFixed(2)})`;
            this.px(X0 + 1 + i * 2.5 + Math.sin(t * 3 + i) * 1.5, Y0 + 15 + f * 6 - 2, 2, 2);
          }
        }
        break;
      }
      case "k": { // campo de chamas: labaredas largas embaixo e pontudas em cima, dançando
        ctx.fillStyle = "rgba(255,120,30,.25)"; this.px(X0, Y0 + 9, 16, 7); // brilho no chão
        for (let i = 0; i < 3; i++) {
          const cx = X0 + 3 + i * 5 + Math.floor(h(x, y, 310 + i) * 2);
          const fase = (t * 2.2 + h(x, y, 314 + i)) % 1;
          const alt = 8 + Math.floor(Math.sin(fase * Math.PI) * 6 + h(x, y, 318 + i) * 4);
          const base = Y0 + 15, balanço = Math.sin(t * 6 + i * 2 + x) * 1.2;
          for (let j = 0; j < alt; j++) {
            const f = j / alt, larg = Math.max(1, Math.round(5 * (1 - f) ** 0.8));
            const desvio = Math.round(balanço * f * f * 2);
            ctx.fillStyle = f < 0.3 ? "#c8280e" : f < 0.65 ? "#ff7a1a" : "#ffb83a";
            this.px(cx - Math.floor(larg / 2) + desvio, base - j, larg, 1);
            if (f < 0.55 && larg >= 3) { ctx.fillStyle = f < 0.3 ? "#ff9a2a" : "#ffe07a"; this.px(cx + desvio, base - j, 1, 1); } // miolo claro
          }
          if (fase < 0.3) { ctx.fillStyle = "rgba(255,230,140,.85)"; this.px(cx + Math.round(balanço * 2), base - alt - 2 - Math.floor(fase * 10)); }
        }
        break;
      }
      case "K": { // brasas e calor subindo
        if (h(x, y, 320) > 0.35) break;
        const fase = (t * 0.5 + h(x, y, 321)) % 1;
        const bx = X0 + 3 + Math.floor(h(x, y, 322) * 10) + Math.round(Math.sin(t * 3 + x) * 0.6);
        ctx.fillStyle = `rgba(255,160,40,${(1 - fase).toFixed(2)})`;
        this.px(bx, Y0 + 13 - Math.floor(fase * 16));
        break;
      }
      case "I": { // faíscas pulando da grama do Planalto
        if (h(x, y, 323) > 0.25) break;
        const fase = (t * 0.9 + h(x, y, 324)) % 1;
        if (fase > 0.12) break;
        const bx = X0 + 2 + Math.floor(h(x, y, 325) * 12), by = Y0 + 4 + Math.floor(h(x, y, 326) * 10);
        ctx.fillStyle = "#c8f4ff"; this.px(bx, by); this.px(bx + 1, by - 1); this.px(bx - 1, by - 2);
        ctx.fillStyle = "rgba(120,200,255,.6)"; this.px(bx + 2, by - 2);
        break;
      }
      case "w": { // reflexos lentos no lago fundo
        const fase = (t * 0.25 + h(x, y, 327)) % 1;
        if (fase > 0.5) break;
        const bx = X0 + 2 + Math.floor(h(x, y, 328) * 10), by = Y0 + 3 + Math.floor(h(x, y, 329) * 10);
        ctx.fillStyle = `rgba(160,200,255,${(Math.sin(fase * 2 * Math.PI) * 0.5).toFixed(2)})`;
        this.px(bx, by, 4, 1);
        break;
      }
      case "G": case "F": case "O": break; // a grama balançando é uma camada só (desenharGrama)
      case "~": { // brilhos na água
        for (let i = 0; i < 2; i++) {
          const fase = (t * 0.45 + h(x, y, 80 + i)) % 1;
          if (fase > 0.6) continue;
          const bx = X0 + 2 + Math.floor(h(x, y, 82 + i) * 10), by = Y0 + 2 + Math.floor(h(x, y, 84 + i) * 12);
          if ([[-3, 0], [5, 0], [0, -3], [0, 3]].some(([dx, dy]) => this.soloEm(bx + dx, by + dy) !== AG)) continue;
          ctx.fillStyle = `rgba(214,236,255,${(Math.sin((fase / 0.6) * Math.PI) * 0.8).toFixed(2)})`;
          this.px(bx + Math.floor(fase * 3), by, fase > 0.2 && fase < 0.45 ? 3 : 2, 1);
        }
        break;
      }
      case ",": { // labaredas na beira da trilha de fogo
        for (const [dx, dy, ox, oy, vx, vy] of [[0, -1, 0, 1, 1, 0], [0, 1, 0, 14, 1, 0], [-1, 0, 1, 0, 0, 1], [1, 0, 14, 0, 0, 1]]) {
          const viz = this.tile(x + dx, y + dy);
          if (viz === "," || viz === "=") continue;
          for (let i = 0; i < 3; i++) {
            const k = 2 + i * 5 + Math.floor(h(x, y, 200 + i + dx * 3 + dy * 7) * 3);
            const bx = X0 + ox + vx * k, by = Y0 + oy + vy * k;
            const fase = (t * 2.2 + h(x, y, 210 + i + dx + dy * 5)) % 1;
            const alt = 2 + Math.floor(Math.sin(fase * Math.PI) * 4);
            ctx.fillStyle = "#c83210"; this.px(bx, by - alt + 1, 2, alt);
            ctx.fillStyle = "#ff8a1a"; this.px(bx, by - alt + 2, 1, alt - 1);
            ctx.fillStyle = "#ffd65a"; this.px(bx, by - 1, 1, 1);
            if (fase < 0.3) { ctx.fillStyle = "rgba(255,200,80,.8)"; this.px(bx + (i % 2), by - alt - 1); }
          }
        }
        break;
      }
      case "E": { // luzinhas espirituais subindo do chão
        if (h(x, y, 220) > 0.35) break;
        const fase = (t * 0.25 + h(x, y, 221)) % 1;
        const bx = X0 + 2 + Math.floor(h(x, y, 222) * 12) + Math.round(Math.sin(t * 1.5 + x) * 1.5);
        const by = Y0 + 14 - Math.floor(fase * 22);
        const a = Math.sin(fase * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(170,240,255,${a.toFixed(2)})`; this.px(bx, by);
        ctx.fillStyle = `rgba(120,200,255,${(a * 0.35).toFixed(2)})`; this.px(bx - 1, by); this.px(bx + 1, by);
        break;
      }
      case "Q": { // brasas vermelhas subindo
        if (h(x, y, 223) > 0.3) break;
        const fase = (t * 0.45 + h(x, y, 224)) % 1;
        const bx = X0 + 3 + Math.floor(h(x, y, 225) * 10) + Math.round(Math.sin(t * 3 + x) * 0.6);
        ctx.fillStyle = `rgba(255,70,30,${(1 - fase).toFixed(2)})`;
        this.px(bx, Y0 + 13 - Math.floor(fase * 14));
        break;
      }
      case "M": { // rio de lava: bolhas e brilho correndo
        for (let i = 0; i < 2; i++) {
          const fase = (t * 0.6 + h(x, y, 226 + i)) % 1;
          const bx = X0 + 2 + Math.floor(h(x, y, 228 + i) * 12), by = Y0 + 2 + Math.floor(h(x, y, 230 + i) * 12);
          if (this.soloEm(bx, by) !== LA || this.soloEm(bx + 2, by + 2) !== LA) continue;
          if (fase < 0.5) { ctx.fillStyle = "#ffe27a"; this.px(bx, by, fase < 0.25 ? 1 : 2, fase < 0.25 ? 1 : 2); }
          else if (fase < 0.62) { ctx.fillStyle = "#ffb347"; this.px(bx - 1, by); this.px(bx + 2, by); this.px(bx, by - 1); }
        }
        const onda = Math.sin(t * 1.5 + x * 0.7 + y * 0.3);
        if (onda > 0.7) { ctx.fillStyle = "rgba(255,240,150,.35)"; this.px(X0 + 4, Y0 + 7 + Math.round(onda * 2), 8, 1); }
        break;
      }
      case "L": { // bolhas de lava
        const fase = (t * 0.7 + h(x, y, 90)) % 1;
        const bx = X0 + 6 + Math.floor(h(x, y, 91) * 4), by = Y0 + 6 + Math.floor(h(x, y, 92) * 4);
        if (this.soloEm(bx, by) !== LA) break;
        if (fase < 0.45) { ctx.fillStyle = "#ffe27a"; this.px(bx, by); }
        else if (fase < 0.8) { ctx.fillStyle = "#ffe27a"; this.px(bx, by, 2, 2); ctx.fillStyle = "#fff6c8"; this.px(bx, by); }
        else if (fase < 0.92) {
          ctx.fillStyle = "#ffb347";
          this.px(bx - 1, by); this.px(bx + 2, by); this.px(bx, by - 1); this.px(bx + 1, by + 2);
        }
        break;
      }
      // ---------- Parte 13: chão mais vivo ----------
      case "d": { // dunas: a areia escorrendo da crista com o vento
        if (h(x, y, 400) > 0.45) break;
        for (let i = 0; i < 2; i++) {
          const fase = (t * 0.55 + h(x, y, 401 + i)) % 1;
          if (fase > 0.7) continue;
          const by = Y0 + 2 + Math.floor(h(x, y, 403 + i) * 12), bx = X0 + Math.floor(fase / 0.7 * 18) - 2;
          if (this.soloEm(bx, by) !== DU) continue;
          const a = Math.sin((fase / 0.7) * Math.PI);
          ctx.fillStyle = `rgba(255,236,180,${(a * 0.8).toFixed(2)})`; this.px(bx, by, 3, 1);
          ctx.fillStyle = `rgba(255,236,180,${(a * 0.35).toFixed(2)})`; this.px(bx - 3, by + (i ? 1 : 0), 2, 1);
        }
        break;
      }
      case "D": { // areia: grãos rolando e o brilho do sol nos cristais de quartzo
        const fase = (t * 0.4 + h(x, y, 405)) % 1;
        if (h(x, y, 406) < 0.18 && fase < 0.5) {
          const bx = X0 + Math.floor(fase * 2 * 14) + 1, by = Y0 + 4 + Math.floor(h(x, y, 407) * 10);
          if (this.soloEm(bx, by) === AR) {
            ctx.fillStyle = "rgba(160,120,60,.7)"; this.px(bx, by);
            ctx.fillStyle = "rgba(255,240,190,.45)"; this.px(bx - 2, by, 2, 1);
          }
        }
        const brilho = (t * 0.3 + h(x, y, 408)) % 1;
        if (h(x, y, 409) < 0.2 && brilho < 0.05) {
          const bx = X0 + 2 + Math.floor(h(x, y, 410) * 12), by = Y0 + 2 + Math.floor(h(x, y, 411) * 12);
          if (this.soloEm(bx, by) === AR) { ctx.fillStyle = "#fffbe8"; this.px(bx, by); ctx.fillStyle = "rgba(255,250,220,.5)"; this.px(bx - 1, by); this.px(bx + 1, by); }
        }
        break;
      }
      case "v": { // ravina: fiozinhos de areia ou pedrinhas caindo lá para o fundo
        if (h(x, y, 412) > 0.4) break;
        const fase = (t * 0.8 + h(x, y, 413)) % 1;
        const bx = X0 + 3 + Math.floor(h(x, y, 414) * 10);
        const areia = this.perto2(x, y, "Dd");
        ctx.fillStyle = areia ? `rgba(230,196,130,${(0.9 - fase).toFixed(2)})` : `rgba(140,130,120,${(0.9 - fase).toFixed(2)})`;
        this.px(bx, Y0 + Math.floor(fase * 14), 1, areia ? 3 : 1);
        break;
      }
      case "J": { // desfiladeiro: poeira caindo dos paredões
        if (h(x, y, 415) > 0.12) break;
        const fase = (t * 0.5 + h(x, y, 416)) % 1;
        if (fase > 0.6) break;
        const bx = X0 + 2 + Math.floor(h(x, y, 417) * 12);
        ctx.fillStyle = `rgba(190,110,80,${(0.7 - fase).toFixed(2)})`;
        this.px(bx, Y0 + Math.floor(fase * 20) - 2); this.px(bx + 1, Y0 + Math.floor(fase * 20));
        break;
      }
      case "N": { // neve cintilando (e, Parte 13, a neve fina correndo rente ao chão com o vento)
        if (h(x, y, 418) < 0.12) {
          const f = (t * 0.7 + h(x, y, 419)) % 1;
          const by = Y0 + 4 + Math.floor(h(x, y, 420) * 10), bx = X0 + Math.floor(f * 20) - 2;
          ctx.fillStyle = `rgba(255,255,255,${(Math.sin(f * Math.PI) * 0.55).toFixed(2)})`;
          this.px(bx, by, 4, 1); this.px(bx + 2, by - 1, 2, 1);
        }
        const fase = (t * 0.35 + h(x, y, 93)) % 1;
        if (fase > 0.07) break;
        const bx = X0 + 2 + Math.floor(h(x, y, 94) * 12), by = Y0 + 2 + Math.floor(h(x, y, 95) * 12);
        if (this.soloEm(bx, by) !== NE) break;
        ctx.fillStyle = "#ffffff"; this.px(bx, by);
        ctx.fillStyle = "rgba(255,255,255,.6)";
        this.px(bx - 1, by); this.px(bx + 1, by); this.px(bx, by - 1); this.px(bx, by + 1);
        break;
      }
      case "V": { // brasas subindo
        if (h(x, y, 96) > 0.3) break;
        const fase = (t * 0.4 + h(x, y, 97)) % 1;
        const bx = X0 + 3 + Math.floor(h(x, y, 98) * 10) + Math.round(Math.sin(t * 3 + x) * 0.6);
        const by = Y0 + 13 - Math.floor(fase * 12);
        ctx.fillStyle = `rgba(255,154,58,${(1 - fase).toFixed(2)})`;
        this.px(bx, by);
        break;
      }
    }
  }

  desenharObjeto(c, x, y) {
    if (!this.dentro(x, y)) return;
    let spr = null;
    const v = h(x, y, 99);
    if (c === "T" || c === "B") {
      const a = this.arvoreDe(x, y);
      if (!a.spr.pronta && this.pintor.vivo && !this.capturando) return; // o pintor entrega já já (só acontece ao aparecer de repente num lugar novo)
      const X = x * P + Math.floor((P - a.spr.width) / 2) + a.dx, Y = y * P + P - a.spr.height + a.dy;
      if (!this.capturando && (X > this.cam.x + this.cam.w || X + a.spr.width < this.cam.x || Y > this.cam.y + this.cam.h)) return; // fora da tela
      const alfa = this.transparencia(a, x, y, X, Y);
      if (alfa < 1) this.ctx.globalAlpha = alfa;
      this.ctx.drawImage(a.spr.img, X * ESC, Y * ESC);
      if (alfa < 1) this.ctx.globalAlpha = 1;
      if (a.spr.luzes && alfa === 1) { // árvore espiritual: as luzinhas da copa piscam
        const t = performance.now() / 1000;
        this.ctx.fillStyle = "#c8faff";
        a.spr.luzes.forEach(([lx, ly], i) => {
          const k = Math.sin(t * 1.6 + i * 2.1 + x * 0.9 + y);
          if (k < 0.2) return;
          this.ctx.globalAlpha = k * 0.9;
          this.px(X + lx, Y + ly);
        });
        this.ctx.globalAlpha = 1;
      }
      return;
    } else if (c === "S") {
      const m = this.muralNoTile.get(y * this.m.largura + x);
      spr = m ? (this.bilhetes.has(m.lugar) ? this.sprites.muralCheio : this.sprites.muralVazio) : this.sprites.placa;
    } else if (c === "R") {
      const r = this.m.ruinas, centro = r && r.x === x && r.y === y;
      spr = centro ? this.sprites.altar : this.sprites.menires[Math.floor(v * this.sprites.menires.length)];
      const X = x * P + Math.floor((P - spr.width) / 2), Y = y * P + P - spr.height - (centro ? 2 : 0);
      const d = this.colar(spr, X, Y);
      // os símbolos acordam quando alguém chega perto
      const dist = Math.hypot(this.vis.x - x, this.vis.y - y);
      if (dist < 4.5) {
        const a = (1 - dist / 4.5) * (0.55 + 0.35 * Math.sin(performance.now() / 600 + x));
        this.ctx.fillStyle = `rgba(130,235,255,${a.toFixed(2)})`;
        for (const [sx, sy] of d.o.simbolos) this.px(d.X + sx, d.Y + sy);
        this.ctx.fillStyle = `rgba(130,235,255,${(a * 0.25).toFixed(2)})`;
        for (const [sx, sy] of d.o.simbolos) { this.px(d.X + sx - 1, d.Y + sy); this.px(d.X + sx + 1, d.Y + sy); }
      }
      return;
    } else if (c === "^") {
      const f = this.capturando || this.ctx.antigo ? null : this.finos.pegar(this.nomeDaMontanha(x, y));
      if (f) { this.ctx.drawImage(f.img, (x * P - (MW - P) / 2) * ESC, (y * P + P) * ESC - f.img.height); return; }
      const spr = this.montanha(x, y);
      this.ctx.drawImage(spr, (x * P - (MW - P) / 2) * ESC, (y * P + P - spr.height) * ESC, MW * ESC, spr.height * ESC);
      return;
    } else if (c === "H") { // centro de cura no estilo do lugar (na Clareira, a casinha vermelha de sempre)
      const s = this.soloT[y][x], cu = this.sprites.curas;
      spr = s === CI ? cu.vulcao : s === NE || this.neveT[y][x] ? cu.neve : s === FL ? cu.musgo
        : s === AR || s === DU ? cu.areia : s === TR ? cu.palafita : s === PL ? cu.planalto : s === ES ? cu.espiritual
        : s === PE ? cu.rochedo : s === FG ? cu.fogo : this.sprites.casa;
      if (spr !== this.sprites.casa) { // os detalhes vivos de cada um
        const X = x * P + Math.floor((P - spr.width) / 2), Y = y * P + P - spr.height - 3, t = performance.now() / 1000;
        const d = this.colar(spr, X, Y, { x, y }), o = d.o;
        if (d.alfa < 1) return;
        if (o.luz) { // luz verde da porta do abrigo do vulcão
          this.ctx.fillStyle = `rgba(160,255,210,${(0.3 + 0.3 * Math.sin(t * 2)).toFixed(2)})`;
          for (const [lx, ly] of o.luz) this.px(d.X + lx, d.Y + ly, 2, 1);
        }
        if (o.ponta && Math.sin(t * 7 + x) > 0.85) { // faísca na ponta do para-raios
          this.ctx.fillStyle = "#c8f4ff";
          const [px, py] = o.ponta;
          this.px(d.X + px - 1, d.Y + py - 1); this.px(d.X + px + 1, d.Y + py - 2); this.px(d.X + px, d.Y + py - 3);
        }
        if (o.lanternas) { // chama azul das lanternas do santuário
          this.ctx.fillStyle = `rgba(150,240,255,${(0.35 + 0.35 * Math.sin(t * 3 + x)).toFixed(2)})`;
          for (const [lx, ly] of o.lanternas) this.px(d.X + lx - 1, d.Y + ly - 1, 4, 5);
        }
        if (o.agua) { // água correndo na frente do posto dos Campos de Chamas
          this.ctx.fillStyle = "rgba(220,240,255,.8)";
          for (let i = 0; i < 3; i++) this.px(d.X + o.agua.x + ((Math.floor(t * 12) + i * 8) % o.agua.w), d.Y + o.agua.y, 2, 1);
        }
        return;
      }
    } else if (c === "h") { // casa de vila (2 tiles; o "j" do lado direito não desenha nada)
      const s = this.soloT[y][x];
      spr = s === NE || this.neveT[y][x] ? this.sprites.casaNeve : s === AR ? this.sprites.casaAreia
        : s === GR ? ((x + y) % 2 ? this.sprites.casaPalha : this.sprites.casaTelha) : s === CI ? this.sprites.casaBrasa : s === TR ? this.sprites.casaCachoeira
        : s === PL ? this.sprites.casaTrovao : s === PE ? this.sprites.casaCristal : this.sprites.casaMusgo;
      const X = x * P + P - Math.floor(spr.width / 2), Y = y * P + P - spr.height;
      const d = this.colar(spr, X, Y, { x, y }), fum = d.o.fumaca;
      if (fum && d.alfa === 1) { // fumacinha saindo da chaminé
        const t = performance.now() / 1000;
        for (let i = 0; i < 4; i++) {
          const f = (t * 0.35 + i / 4 + h(x, y, 240)) % 1;
          this.ctx.fillStyle = `rgba(220,226,236,${(0.55 * (1 - f)).toFixed(2)})`;
          const fx = d.X + fum.x + Math.round(Math.sin(f * 5 + i) * 2 + f * 4), fy = d.Y + fum.y - Math.round(f * 16);
          const tam = 1 + Math.floor(f * 3);
          this.px(fx, fy, tam, tam);
        }
      }
      return;
    } else if (c === "c") { // cristais (cada um com sua cor) que brilham de vez em quando
      spr = this.sprites.cristais[Math.floor(v * this.sprites.cristais.length)];
      const X = x * P + Math.floor((P - spr.width) / 2), Y = y * P + P - spr.height;
      const d = this.colar(spr, X, Y);
      const t = performance.now() / 1000, k = Math.sin(t * 1.7 + x * 2.3 + y * 1.1);
      if (k > 0.85) {
        this.ctx.fillStyle = `rgba(255,255,255,${((k - 0.85) * 6).toFixed(2)})`;
        const [bx, by] = d.o.brilho.map((n, i) => n + (i ? d.Y : d.X));
        this.px(bx, by); this.px(bx - 1, by); this.px(bx + 1, by); this.px(bx, by - 1); this.px(bx, by + 1);
      }
      return;
    } else if (c === "i") {
      spr = this.sprites.pararaios;
    } else if (c === "o") {
      spr = this.sprites.caverna;
    } else if (c === "W") {
      const s = this.soloT[y][x];
      spr = s === NE || this.neveT[y][x] ? this.sprites.pocoNeve : s === AR ? this.sprites.pocoAreia : this.sprites.poco;
    } else if (c === "X") {
      spr = this.sprites.bau;
      const X = x * P + Math.floor((P - spr.width) / 2), Y = y * P + P - spr.height - 1;
      this.colar(spr, X, Y);
      const a = 0.35 + 0.3 * Math.sin(performance.now() / 400 + x); // brilho saindo da fresta
      this.ctx.fillStyle = `rgba(255,200,80,${a.toFixed(2)})`;
      this.px(X + 2, Y + 5, spr.width - 4, 1);
      return;
    } else if (c === "U") {
      spr = this.sprites.ruinasD[Math.floor(v * this.sprites.ruinasD.length)];
      const X = x * P + Math.floor((P - spr.width) / 2), Y = y * P + P - spr.height;
      const d = this.colar(spr, X, Y);
      const a = 0.4 + 0.4 * Math.sin(performance.now() / 700 + x * 3); // runas pulsando
      this.ctx.fillStyle = `rgba(255,60,30,${a.toFixed(2)})`;
      for (const [sx, sy] of d.o.runas) this.px(d.X + sx, d.Y + sy);
      return;
    } else if (c === "C") {
      const k = this.m.castelo;
      if (!k || x !== k.x || y !== k.y + k.h - 1) return; // desenha uma vez, pelo canto de baixo
      spr = this.sprites.castelo;
      const X = x * P + Math.floor((k.w * P - spr.width) / 2), Y = (k.y + k.h) * P - spr.height;
      this.colar(spr, X, Y);
      const t = performance.now() / 1000; // janelas com fogo tremulando
      for (const [jx, jy] of spr.janelas) {
        const a = 0.55 + 0.35 * Math.sin(t * 5 + jx * 0.7 + jy);
        this.ctx.fillStyle = `rgba(255,${Math.round(90 + a * 80)},30,${a.toFixed(2)})`;
        this.px(X + jx, Y + jy, 2, 3);
      }
      return;
    } else if (c === "A") {
      const an = this.m.espiritual?.ancia;
      if (!an || x !== an.x || y !== an.y) return;
      const a = this.arv.pegar("ancia:0", 2);
      const X = x * P + Math.floor((P - a.width) / 2), Y = y * P + P - a.height;
      const alfa = this.transparencia(this.velhinha ??= {}, x, y, X, Y, a);
      this.ctx.globalAlpha = alfa;
      this.ctx.drawImage(a.img, X * ESC, Y * ESC);
      this.ctx.globalAlpha = 1;
      const t = performance.now() / 1000;
      for (const [i, [lx, ly]] of a.luzes.entries()) {
        const k = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.7);
        this.ctx.fillStyle = `rgba(190,250,255,${(0.3 + k * 0.7).toFixed(2)})`;
        this.px(X + lx, Y + ly);
        if (k > 0.8) { this.ctx.fillStyle = "rgba(160,230,255,.35)"; this.px(X + lx - 1, Y + ly, 3, 1); this.px(X + lx, Y + ly - 1, 1, 3); }
      }
      return;
    }
    if (!spr) return;
    const subir = c === "H" ? 3 : 0; // a casa fica um pouco acima, com o tapete da porta à mostra
    const X = x * P + Math.floor((P - spr.width) / 2), Y = y * P + P - spr.height - subir;
    if (spr.fino) this.colar(spr, X, Y, c === "H" ? { x, y } : null);
    else this.ctx.drawImage(spr, X * ESC, Y * ESC, spr.width * ESC, spr.height * ESC);
  }

  // ---------- Árvores altas ----------
  // Os desenhos de árvore usados em volta da tela que ainda não existem (o pintor.js faz antes de precisar)
  arvoresPorPerto() {
    const px = this.pos.x, py = this.pos.y, k = `${px >> 2},${py >> 2}`;
    if (this.pertoDe !== k || !this.pertoLista) {
      this.pertoDe = k; this.pertoLista = new Set();
      for (let y = py - 16; y <= py + 20; y++) for (let x = px - 20; x <= px + 20; x++) {
        const c = this.tile(x, y);
        if ((c === "T" || c === "B") && this.dentro(x, y)) this.pertoLista.add(this.arvoreDe(x, y).spr);
        else if (c === "A") this.pertoLista.add(this.arv.pegar("ancia:0", 2));
        else if (c === "^" && this.dentro(x, y)) this.finos.pegar(this.nomeDaMontanha(x, y));
        else if ("SRHhciWXUC".includes(c)) { const s = this.desenhoAntigo(c, x, y); if (s?.fino) this.finos.pegar(s.fino); }
      }
      const mg = this.m.miragem;
      if (mg && Math.hypot(mg.x - px, mg.y - py) < 40) for (const n of this.arv.listas.palmeira) this.pertoLista.add(this.arv.pegar(n, 0));
      const perto = (n) => Math.abs(n.x - px) < 22 && Math.abs(n.y - py) < 20;
      for (const n of this.gente || []) if (perto(n)) { this.finos.pegar("gente-" + n.visual); this.finos.pegar(`gente-${n.visual}*`); }
      for (const f of this.ossadas || []) if (perto(f)) this.finos.pegar(`fossil${f.enterrado ? "E" : ""}-${f.tipo}`);
    }
    for (const a of this.pertoLista) if (a.pronta) this.pertoLista.delete(a);
    return this.pertoLista;
  }

  // Quem não pode sumir atrás de uma copa: o jogador, os moradores e as criaturas (em pixels de arte)
  quemEstaAtras(dt) {
    const jx = this.vis.x * P + 8, jy = this.vis.y * P + 16, v = this.cam, lista = [[jx, jy, 9, 30, 0.24]];
    const por = (x, y, meia, alt, k) => { if (x > v.x - 20 && x < v.x + v.w + 20 && y > v.y && y < v.y + v.h + 40) lista.push([x, y, meia, alt, k]); };
    for (const b of this.ambiente?.bichos || []) if (b.tipo.selvagem) por(b.x, b.y, 9, 18, 0.45);
    this.atras = lista;
    this.passoAlfa = Math.min(1, dt * 7);
  }

  // A copa fica meio transparente enquanto tem alguém atrás dela (muda aos poucos)
  transparencia(a, x, y, X, Y, spr = a.spr, minimo = 0) {
    if (!this.atras || this.capturando) return 1;
    const pe = y * P + P, meio = X + spr.width / 2, raio = spr.width * 0.46;
    let alvo = 1;
    for (const [px, py, meia, alt, k] of this.atras) {
      if (py > pe - 1 || py - alt > pe || py < Y + 3 || Math.abs(px - meio) > raio + meia * 0.5) continue;
      if (py - alt > Y + spr.height * 0.74 && Math.abs(px - meio) > 6) continue; // só o tronco está na frente, e do lado
      alvo = Math.min(alvo, k);
    }
    if (minimo && alvo < 1) alvo = alvo < 0.3 ? minimo : 0.72; // casas: só apagam bastante quando é o jogador que está atrás
    a.alfa = (a.alfa ?? 1) + (alvo - (a.alfa ?? 1)) * this.passoAlfa;
    if (a.alfa > 0.985) a.alfa = 1;
    return a.alfa;
  }

  // O tamanho da árvore depende do que ela taparia: quanto mais importante, menor ela é
  tamanhoDaArvore(x, y) {
    const olha = (dx, alt, letras) => {
      for (let j = 1; j <= alt; j++) for (let i = -dx; i <= dx; i++) if (letras.includes(this.tile(x + i, y - j)) || (j < 3 && this.temMorador(x + i, y - j))) return true;
      return false;
    };
    if (olha(1, 2, "HhjWSRXUCoZ")) return 0;
    if (this.temMorador(x, y - 3) || olha(1, 3, "HhjSRXUCo") || olha(1, 2, ".=,")) return 1;
    for (let j = 1; j <= 3; j++) for (let i = -1; i <= 1; i++) if (this.temToca(x + i, y - j)) return j < 3 ? 0 : 1; // o buraco do esquilo e do pica-pau fica à vista
    return h(x, y, 107) < 0.18 ? 1 : 2; // umas mais novas no meio
  }
  moradoresEm(lista) {
    this.lugaresMoradores = new Set(lista.map((n) => n.y * this.m.largura + n.x));
    this.cacheArvores?.clear();
    for (let y = 0; y < this.m.altura; y++) for (let x = 0; x < this.m.largura; x++) if ("TB".includes(this.tile(x, y))) this.arvoreDe(x, y); // tudo escolhido no carregamento, nada para calcular andando
  }
  temMorador(x, y) { return !!this.lugaresMoradores?.has(y * this.m.largura + x); }
  temToca(x, y) { return this.tile(x, y) === "T" && this.especieDe(x, y).startsWith("velha") && /Toca|Ninho/.test(this.especieDe(x, y)); }
  especieDe(x, y) {
    this.especies ??= new Map();
    const k = y * this.m.largura + x;
    if (!this.especies.has(k)) this.especies.set(k, this.escolherArvore(x, y));
    return this.especies.get(k);
  }

  // Qual desenho antigo o mapa usa nesse tile (sem desenhar nada)
  desenhoAntigo(ch, x, y) {
    const antes = this.ctx;
    let achou = null;
    this.ctx = { antigo: true, drawImage: (s) => { achou ??= s; }, fillRect() {}, save() {}, restore() {} };
    try { this.desenharObjeto(ch, x, y); } finally { this.ctx = antes; }
    return achou;
  }

  nomeDaMontanha(x, y) {
    this.nomesM ??= new Map();
    const k = y * this.m.largura + x;
    if (!this.nomesM.has(k)) this.nomesM.set(k, this.tipoDaMontanha(x, y).join(":"));
    return this.nomesM.get(k);
  }
  tipoDaMontanha(x, y) {
    const s = this.soloT[y][x];
    const tipo = this.neveT[y][x] || s === NE ? "neve" : s === AR ? "arenito" : s === CI ? "basalto"
      : s === DM || s === DS ? "infernal" : s === ES ? "espiritual" : s === TR ? "terra" : s === PL ? "ardosia"
      : s === PE ? "granito" : s === FG ? "basalto" : s === DU ? "arenito" : "cinza";
    const k = Math.floor(h(x, y, 99) * VARIANTES_M);
    const cob = tipo === "cinza" ? this.pedraSolta(x, y)?.cobertura ?? null : null;
    return ["montanha", tipo, s, k, cob ?? "null"];
  }
  montanha(x, y) { // a antiga (primeira pessoa e enquanto a fina não chega)
    const chave = this.nomeDaMontanha(x, y), [, tipo, s, k, cob] = this.tipoDaMontanha(x, y);
    this.montanhas ??= new Map();
    if (!this.montanhas.has(chave)) this.montanhas.set(chave, criarMontanha(tipo, s, k, cob === "null" ? null : cob));
    return this.montanhas.get(chave);
  }

  // Pedrinha solta no campo (não faz parte da cordilheira): o que tem nela depende do que há em volta.
  //   perto da Floresta Sombria → musgo verde-escuro OU um esquilo em cima
  //   perto de um bosque        → musgo
  //   perto de árvores soltas   → raízes OU uma cobra do lado
  //   no campo aberto           → rocha pura
  pedraSolta(x, y) {
    this.pedras ??= new Map();
    const chave = y * this.m.largura + x;
    if (this.pedras.has(chave)) return this.pedras.get(chave);
    let info = null;
    const s = this.soloT[y][x];
    const vizinhoPedra = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.tile(x + dx, y + dy) === "^");
    if (!vizinhoPedra && (s === GR || s === FL) && !this.neveT[y][x]) {
      const conta = (R, f) => { let n = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (this.dentro(x + dx, y + dy) && f(x + dx, y + dy)) n++; return n; };
      const sombria = s === FL || conta(3, (a, b) => this.soloT[b][a] === FL) > 0;
      const arvores = conta(2, (a, b) => this.tile(a, b) === "T");
      const sorte = h(x, y, 140) < 0.5;
      if (sombria) info = sorte ? { cobertura: "musgoEscuro" } : { cobertura: "pura", bicho: "esquilo" };
      else if (arvores >= 4) info = { cobertura: "musgo" };
      else if (arvores >= 1) info = sorte ? { cobertura: "raizes" } : { cobertura: "pura", bicho: "cobra" };
      else info = { cobertura: "pura" };
    }
    this.pedras.set(chave, info);
    return info;
  }

  // Qual árvore fica em cada tile de árvore (T) ou de mata fechada da borda (B)
  arvoreDe(x, y) {
    this.cacheArvores ??= new Map();
    const chave = y * this.m.largura + x;
    if (!this.cacheArvores.has(chave)) {
      const borda = this.tile(x, y) === "B";
      this.cacheArvores.set(chave, { spr: this.arv.pegar(this.especieDe(x, y), this.tamanhoDaArvore(x, y)),
        dx: borda ? Math.round((h(x, y, 105) - 0.5) * 4) : 0, dy: borda ? Math.round(h(x, y, 106) * 2) : 0 });
    }
    return this.cacheArvores.get(chave);
  }

  escolherArvore(x, y) {
    const A = this.arv, s = this.soloT[y][x], r = h(x, y, 99);
    const pega = (nome) => { const l = A.listas[nome]; return l[Math.floor(h(x, y, 101) * l.length)]; }; // "especie:variante"
    const perto = (R, f) => {
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (this.dentro(x + dx, y + dy) && f(x + dx, y + dy)) return true;
      return false;
    };
    const soloPerto = (alvo, R) => perto(R, (a, b) => this.soloT[b][a] === alvo);
    const neve = this.neveT[y][x] || s === NE;
    const hibrida = () => pega(["redondaEscura", "pinheiroClaro", "robusta"][Math.floor(h(x, y, 104) * 3)]);

    if (this.tile(x, y) === "B") {
      const lista = neve ? "bordaNeve" : s === AR || s === DU ? "bordaDeserto" : s === CI || s === FG ? "bordaVulcao" : s === FL || s === PL ? "bordaSombria"
        : s === ES ? "bordaEspiritual" : s === DM || s === DS ? "bordaDemoniaca" : s === TR ? "bordaTropical"
        : s === PE ? "bordaSombria" : "bordaCampo";
      return pega(lista);
    }
    let spr;
    if (s === ES) return pega("espiritual");
    if (s === DM || s === DS) return pega("morta");
    if (s === TR) return perto(2, (a, b) => "~w".includes(this.tile(a, b))) ? pega("palmeira") : pega("tropical");
    if (s === PL || s === PE) return pega("seca");
    if (s === FG) return pega("queimada");
    if (s === AR) spr = perto(3, (a, b) => this.tile(a, b) === "~") ? pega("palmeira") : pega("seca");
    else if (s === CI) {
      const borda = perto(2, (a, b) => ![CI, LA, AG].includes(this.soloT[b][a]));
      spr = borda || r < 0.35 ? pega("queimada") : r < 0.68 ? pega("rochaVulcanica") : pega("lavaEndurecida");
    } else if (soloPerto(CI, 3)) spr = pega("queimada"); // transição para o vulcão
    else if (soloPerto(AR, 3) || soloPerto(DU, 3)) spr = pega("seca"); // Parte 13: transição para o deserto, sem árvore verde
    else if (neve || soloPerto(NE, 2)) spr = pega("pinheiroPoucaNeve");
    else if (s === FL) {
      if (soloPerto(GR, 2)) spr = hibrida();
      else if (r < 0.13) spr = r < 0.065 ? pega("velhaToca") : pega("velhaSombria");
      else spr = pega("floresta");
    } else if (soloPerto(FL, 2)) spr = hibrida();
    else {
      let bosque = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (this.tile(x + dx, y + dy) === "T") bosque++;
      if (bosque >= 6 && r < 0.13) spr = r < 0.065 ? pega("velhaNinho") : pega("velha");
      else spr = pega("arvores");
    }
    return spr;
  }

  // Lugares especiais usados pelo ambiente (tocas, ninhos, pedras com bicho, fumarolas)
  acharEspeciais() {
    const e = { ninhos: [], tocas: [], pedrasEsquilo: [], pedrasCobra: [], fumarolas: [] };
    for (let y = 0; y < this.m.altura; y++) {
      for (let x = 0; x < this.m.largura; x++) {
        const c = this.tile(x, y);
        if (c === "T") {
          const { spr, dx, dy } = this.arvoreDe(x, y);
          if (spr.toca) {
            const X = x * P + Math.floor((P - spr.width) / 2) + dx + spr.toca.x, Y = y * P + P - spr.height + dy + spr.toca.y;
            (this.soloT[y][x] === FL ? e.tocas : e.ninhos).push({ x: X, y: Y, ty: y });
          }
        } else if (c === "^") {
          const info = this.pedraSolta(x, y);
          if (info?.bicho === "esquilo") { const p = this.picoDe(x, y); e.pedrasEsquilo.push({ x: p.x, y: p.y + 2, ty: y }); }
          if (info?.bicho === "cobra") e.pedrasCobra.push({ x: x * P + 8 + (h(x, y, 142) < 0.5 ? -9 : 9), y: y * P + 15, ty: y, pedraX: x * P + 8 });
        } else if (this.ehFumarola(x, y)) e.fumarolas.push({ x: x * P + 8, y: y * P + 9 });
      }
    }
    return e;
  }

  ehFumarola(x, y) { return this.tile(x, y) === "V" && h(x, y, 130) < 0.045; }

  // Ponto mais alto da montanha do tile (em pixels de arte do mundo), para quem fica em cima dela
  picoDe(x, y) {
    const spr = this.finos.prontos.get(this.nomeDaMontanha(x, y)) || this.montanha(x, y);
    return { x: x * P - (MW - P) / 2 + spr.pico.x + 0.5, y: y * P + P - spr.height + spr.pico.y };
  }

  desenharPegadas(t) {
    const ctx = this.ctx;
    this.pegadas = this.pegadas.filter((p) => t - p.t < 5);
    for (const p of this.pegadas) {
      ctx.globalAlpha = 1 - (t - p.t) / 5;
      ctx.fillStyle = p.tile === "N" ? "#9cb9d0" : "#b08c48";
      const X = p.x * P, Y = p.y * P;
      if (p.dir === "cima" || p.dir === "baixo") {
        this.px(X + 6, Y + 6, 1, 2); this.px(X + 9, Y + 10, 1, 2);
      } else {
        this.px(X + 5, Y + 8, 2, 1); this.px(X + 9, Y + 11, 2, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  desenharJogador(t) {
    const ctx = this.ctx;
    const px = Math.round((this.vis.x * T) / ESC) * ESC, py = Math.round((this.vis.y * T) / ESC) * ESC;
    const dist = Math.abs(this.vis.x - this.pos.x) + Math.abs(this.vis.y - this.pos.y);
    // Um ciclo de andar = 2 passos (um pé de cada vez), acompanhando o quanto ele já andou do quadradinho
    const anda = dist > 0.01, falta = Math.min(1, Math.max(Math.abs(this.vis.x - this.pos.x), Math.abs(this.vis.y - this.pos.y)));
    const passo = anda ? (((this.passos % 2) + 1 - falta) / 2) % 1 : null;
    this.ocioso ??= new Ocioso();
    this.ocioso.trocar(this.heroi); // cada personagem tem as próprias animações
    this.ocioso.passar(Math.max(0, Math.min(0.1, t - (this.tOcioso ?? t))), !anda && (this.cena || !this.ocupado?.())); // cena: ele registrando um bilhete
    this.tOcioso = t;
    desenharPersonagem(ctx, px, py, { heroi: this.heroi, chao: this.tile(this.pos.x, this.pos.y), dir: this.dir, passo, t, piscando: !anda && t % 3.5 < 0.13, sobretudo: this.sobretudo, ocioso: this.ocioso, escala: ESC });

    // Grama alta cobre os pés
    const tile = this.tile(this.pos.x, this.pos.y);
    if (dist < 0.3 && (tile === "G" || tile === "F")) {
      const cores = TUFO[SOLO[tile]];
      const ax = px / ESC, ay = py / ESC;
      for (let i = 0; i < 7; i++) {
        const alt = 2 + (i % 2);
        const vento = Math.sin(t * 1.8 - (ax + i * 2) * 0.06) > 0.55 ? 1 : 0;
        ctx.fillStyle = cores[1]; this.px(ax + 2 + i * 2, ay + 16 - alt, 1, alt);
        ctx.fillStyle = cores[2]; this.px(ax + 2 + i * 2 + vento, ay + 16 - alt, 1, 1);
      }
    }
  }
}
