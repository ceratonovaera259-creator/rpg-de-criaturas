// Construções da Parte 9, desenhadas pixel a pixel (em pixels de arte; o mapa amplia 3x):
// casas das vilas (neve, musgo e areia), poços, baú do Desfiladeiro, ruínas demoníacas
// e o castelo do Rei e da Rainha Demônio.
//
// O pé de cada construção fica na última linha do canvas. Algumas guardam pontos
// especiais (janelas acesas, runas, chaminé, varanda do Rei) para o mapa animar.

function h(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

class Pincel {
  constructor(w, hh) {
    this.c = document.createElement("canvas");
    this.c.width = w; this.c.height = hh;
    this.w = w; this.h = hh;
    this.ctx = this.c.getContext("2d");
  }
  p(x, y, cor) { if (cor) { this.ctx.fillStyle = cor; this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } }
  r(x, y, w, hh, cor) { this.ctx.fillStyle = cor; this.ctx.fillRect(x, y, w, hh); }
  // contorno de 1px em volta de tudo o que já foi pintado
  contorno(cor) {
    const d = this.ctx.getImageData(0, 0, this.w, this.h).data;
    const cheio = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && d[(y * this.w + x) * 4 + 3] > 0;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (cheio(x, y)) continue;
      if (cheio(x + 1, y) || cheio(x - 1, y) || cheio(x, y + 1) || cheio(x, y - 1)) this.p(x, y, cor);
    }
  }
}

// ---------- Casas das vilas (2 tiles de largura) ----------
function telhadoTriangulo(pc, x0, x1, base, alto, cores, semente, neve = false) {
  // cores: [escuro, médio, claro]
  const meio = (x0 + x1) / 2;
  for (let y = base - alto; y <= base; y++) {
    const meia = ((y - (base - alto)) / alto) * ((x1 - x0) / 2 + 2);
    for (let x = Math.floor(meio - meia); x <= Math.ceil(meio + meia); x++) {
      if (x < x0 - 2 || x > x1 + 2) continue;
      const r = h(x, y, semente);
      let c = x < meio ? cores[2] : cores[1];
      if ((y + (x % 2)) % 3 === 0) c = cores[0]; // fileiras de telha/palha
      if (r < 0.08) c = cores[0];
      if (neve) {
        const topoNeve = y - (base - alto) < alto * 0.75 || r < 0.2;
        if (topoNeve) c = x < meio ? (r < 0.15 ? "#c9ddec" : "#ffffff") : (r < 0.2 ? "#94afc6" : "#d6e6f2");
      }
      pc.p(x, y, c);
    }
  }
}

function janela(pc, x, y, w = 4, hh = 4, moldura = "#3a2412") {
  pc.r(x - 1, y - 1, w + 2, hh + 2, moldura);
  pc.r(x, y, w, hh, "#ffcf5c");
  pc.r(x, y, w, 1, "#fff0a8");
  pc.r(x + Math.floor(w / 2), y, 1, hh, moldura);
  pc.r(x, y + Math.floor(hh / 2), w, 1, moldura);
}

function casaNeve() { // cabana de toras com o telhado coberto de neve, chaminé e pingentes de gelo
  const pc = new Pincel(30, 30);
  // paredes de toras
  for (let y = 14; y < 29; y++) {
    for (let x = 3; x < 27; x++) {
      const tora = (y - 14) % 3;
      pc.p(x, y, tora === 0 ? "#4a2a14" : tora === 1 ? "#8a5a30" : "#6e4422");
    }
    pc.p(3, y, "#3a2010"); pc.p(26, y, "#3a2010");
  }
  for (const x of [2, 27]) for (let y = 14; y < 29; y += 3) { pc.p(x, y + 1, "#a8743a"); pc.p(x, y + 2, "#6e4422"); }
  // porta e janela
  pc.r(12, 20, 6, 9, "#3a2010"); pc.r(13, 21, 4, 8, "#7a4a24"); pc.p(16, 25, "#ffd84a");
  janela(pc, 5, 18); janela(pc, 21, 18);
  // chaminé de pedra
  pc.r(20, 2, 4, 9, "#6e6e72"); pc.r(20, 2, 1, 9, "#9a9aa0"); pc.r(19, 1, 6, 2, "#ffffff");
  telhadoTriangulo(pc, 1, 28, 14, 11, ["#5a3418", "#7a4a24", "#94602f"], 11, true);
  for (let x = 2; x < 28; x += 3) { pc.p(x, 15, "#d8f0ff"); if (h(x, 1, 12) < 0.6) pc.p(x, 16, "#a8d8f0"); } // pingentes
  // neve no chão, encostada na parede
  for (let x = 1; x < 29; x++) if (h(x, 2, 13) < 0.7) pc.p(x, 29, "#ffffff");
  pc.contorno("#1a1018");
  pc.c.fumaca = { x: 22, y: 0 };
  return pc.c;
}

function casaMusgo() { // casa de madeira escura com telhado de palha tomado pelo musgo e lanterna
  const pc = new Pincel(30, 30);
  for (let y = 15; y < 29; y++) {
    for (let x = 4; x < 26; x++) pc.p(x, y, x % 4 === 0 ? "#2a180c" : h(x, y, 21) < 0.1 ? "#3e2614" : "#4e3220");
  }
  pc.r(4, 15, 22, 1, "#2a180c");
  // porta redonda em cima
  pc.r(12, 20, 6, 9, "#1a0e06"); pc.r(13, 19, 4, 1, "#1a0e06"); pc.r(13, 21, 4, 8, "#5a361c"); pc.p(16, 25, "#c8a040");
  janela(pc, 6, 19, 3, 4, "#2a180c"); janela(pc, 21, 19, 3, 4, "#2a180c");
  telhadoTriangulo(pc, 2, 27, 15, 13, ["#1f3a1a", "#2f5a2a", "#4a7a38"], 22);
  for (let i = 0; i < 18; i++) { // tufos de musgo e folhinhas pendendo
    const x = 2 + Math.floor(h(i, 3, 23) * 26), y = 4 + Math.floor(h(i, 4, 23) * 12);
    pc.p(x, y, h(i, 5, 23) < 0.5 ? "#6a9a44" : "#8aba5a");
  }
  for (let x = 3; x < 27; x += 2) pc.p(x, 16, h(x, 6, 24) < 0.5 ? "#2f5a2a" : "#4a7a38");
  // lanterna pendurada
  pc.r(25, 17, 1, 2, "#2a180c"); pc.r(24, 19, 3, 3, "#ffcf5c"); pc.p(25, 20, "#fff6c8");
  // cogumelos na base
  pc.p(5, 28, "#d8342c"); pc.p(6, 28, "#ffffff"); pc.p(5, 27, "#e8453a");
  pc.contorno("#0a0806");
  return pc.c;
}

function casaAreia() { // casa de adobe de teto reto, com toldo listrado e potes de barro
  const pc = new Pincel(30, 28);
  for (let y = 9; y < 27; y++) {
    for (let x = 3; x < 27; x++) {
      const r = h(x, y, 31);
      pc.p(x, y, x < 6 ? "#e8c890" : r < 0.06 ? "#b08050" : r > 0.95 ? "#f0d8a8" : "#d8b07a");
    }
  }
  pc.r(2, 7, 26, 3, "#c09058"); pc.r(2, 7, 26, 1, "#f0d8a8"); // parapeito
  for (let x = 4; x < 27; x += 5) pc.r(x, 5, 2, 2, "#c09058");
  for (let x = 5; x < 26; x += 6) pc.p(x, 11, "#6a4a2a"); // pontas das vigas
  // porta em arco
  pc.r(12, 16, 6, 11, "#3a2410"); pc.r(13, 15, 4, 1, "#3a2410");
  // toldo listrado
  for (let x = 9; x < 21; x++) for (let y = 12; y < 15; y++) pc.p(x, y + (x % 2 ? 0 : 0), Math.floor((x - 9) / 2) % 2 ? "#ffffff" : "#d8343a");
  for (let x = 9; x < 21; x += 2) pc.p(x, 15, "#d8343a");
  // janelinhas escuras
  pc.r(5, 14, 3, 4, "#4a3018"); pc.r(22, 14, 3, 4, "#4a3018"); pc.p(6, 14, "#ffcf5c");
  // potes
  pc.r(3, 24, 3, 3, "#a85a2a"); pc.p(4, 23, "#a85a2a"); pc.r(24, 23, 3, 4, "#8a4a22"); pc.p(25, 22, "#8a4a22");
  pc.contorno("#3a2410");
  return pc.c;
}

// Beta 3.0 Parte 2: casas das vilas novas. Todas têm o mesmo molde (parede, porta, 2 janelas e telhado de
// duas águas), então a primeira pessoa também sabe montar; muda o material e os enfeites de cada lugar.
function casaVila({ parede, telhado, semente, porta = "#5a361c", moldura = "#3a2412", contorno = "#1a1018", enfeite }) {
  const pc = new Pincel(30, 30);
  for (let y = 15; y < 29; y++) for (let x = 4; x < 26; x++) pc.p(x, y, parede(x, y, h(x, y, semente)));
  pc.r(12, 20, 6, 9, moldura); pc.r(13, 19, 4, 1, moldura); pc.r(13, 21, 4, 8, porta); pc.p(16, 25, "#ffd84a");
  janela(pc, 6, 19, 3, 4, moldura); janela(pc, 21, 19, 3, 4, moldura);
  telhadoTriangulo(pc, 2, 27, 15, 13, telhado, semente + 1);
  enfeite?.(pc);
  pc.contorno(contorno);
  return pc.c;
}
const tabuas = (a, b, c) => (x, y, r) => (y % 4 === 0 ? a : r < 0.12 ? c : b); // tábuas deitadas
const blocos = (junta, claro, medio) => (x, y, r) => ((y % 4 === 0 || (x + Math.floor(y / 4) * 3) % 6 === 0) ? junta : x < 9 || r < 0.12 ? claro : medio); // pedras
function floreira(pc, x) { pc.r(x, 24, 5, 1, "#7a4a24"); for (const [i, c] of ["#e8506a", "#5fb04a", "#ffd23a", "#5fb04a", "#e8506a"].entries()) pc.p(x + i, 23, c); }

const casaPalha = () => casaVila({ // Clareira: madeira clara com telhado de palha
  parede: tabuas("#a87a48", "#d8b07a", "#c89a62"), telhado: ["#a87a2c", "#d0a448", "#ecc86a"], semente: 141, contorno: "#3a2412",
  enfeite: (pc) => { floreira(pc, 5); floreira(pc, 20); for (let x = 3; x < 27; x += 2) pc.p(x, 16, "#d0a448"); },
});
const casaTelha = () => casaVila({ // Clareira: madeira clara com telha de barro
  parede: tabuas("#b08a58", "#e4c28e", "#d0a870"), telhado: ["#8a3420", "#b84c30", "#d86a48"], semente: 143, contorno: "#3a2412",
  enfeite: (pc) => { floreira(pc, 5); floreira(pc, 20); },
});
const casaBrasa = () => casaVila({ // Vulcão: basalto com telhado de placas escuras e uma forja acesa do lado
  parede: blocos("#1a100e", "#6a5146", "#4a332c"), telhado: ["#1e1a1e", "#3a3236", "#5a4e50"], semente: 145, porta: "#7a3a1c", moldura: "#1a100e", contorno: "#0a0605",
  enfeite: (pc) => { pc.r(24, 25, 3, 3, "#2a1a16"); pc.r(24, 25, 3, 2, "#ff8a2a"); pc.p(25, 24, "#ffd84a"); for (const [x, y] of [[8, 9], [19, 11], [14, 6]]) pc.p(x, y, "#e8601e"); },
});
const casaCachoeira = () => casaVila({ // Selva: bambu com telhado de folhas de palmeira
  parede: (x, y, r) => (x % 3 === 0 ? "#8a7a3a" : y % 7 === 0 ? "#a8923e" : r < 0.1 ? "#b8a850" : "#d0c068"), telhado: ["#2a6a24", "#3f8f34", "#66b84a"], semente: 147, contorno: "#1a2a10",
  enfeite: (pc) => { for (let x = 1; x < 29; x += 3) { pc.p(x, 16, "#3f8f34"); pc.p(x + 1, 17, "#2a6a24"); } pc.p(4, 27, "#ff5a8a"); pc.p(5, 26, "#ff8ab0"); pc.p(5, 28, "#3f8f34"); },
});
const casaTrovao = () => casaVila({ // Planalto: ardósia, com um para-raios em cima
  parede: blocos("#1c2228", "#64727e", "#48545e"), telhado: ["#242c36", "#3a4654", "#566476"], semente: 149, porta: "#34506a", moldura: "#12161a", contorno: "#0c1014",
  enfeite: (pc) => { pc.r(15, 0, 1, 4, "#c8d0dc"); pc.p(14, 0, "#ffe85a"); pc.p(16, 0, "#ffe85a"); },
});
const casaCristal = () => casaVila({ // Rochedos: pedra clara com cristais crescendo na parede
  parede: blocos("#5e5850", "#b8b0a4", "#968e82"), telhado: ["#4a4258", "#6a5e80", "#8c7ea8"], semente: 151, porta: "#5a4a6a", moldura: "#3a3440", contorno: "#1e1a24",
  enfeite: (pc) => { for (const [x, a, c, l] of [[4, 5, "#2aa8d0", "#8af0ff"], [6, 3, "#8a4ad0", "#c8a0ff"], [24, 4, "#d04a8a", "#ffa0d0"], [26, 6, "#2aa8d0", "#8af0ff"]]) { pc.r(x, 29 - a, 1, a, c); pc.p(x, 29 - a, l); } },
});

function poco(estilo) { // poço de pedra com telhadinho e balde
  const pc = new Pincel(16, 20);
  const pedra = estilo === "areia" ? ["#b08050", "#d8b07a", "#f0d8a8"] : ["#5e5e62", "#8a8a90", "#b4b4ba"];
  pc.r(4, 1, 1, 12, "#5a3418"); pc.r(11, 1, 1, 12, "#5a3418");
  const telha = estilo === "areia" ? ["#d8343a", "#ffffff"] : ["#7a4a24", "#94602f"];
  for (let x = 2; x < 14; x++) for (let y = 0; y < 3; y++) pc.p(x, y + Math.abs(x - 7.5) / 4, x % 2 ? telha[0] : telha[1]);
  if (estilo === "neve") for (let x = 2; x < 14; x++) pc.p(x, Math.abs(x - 7.5) / 4, "#ffffff");
  pc.r(5, 4, 6, 1, "#3a2010"); pc.r(7, 5, 1, 4, "#8a6a4a"); pc.r(6, 9, 3, 2, "#7a5230"); // corda e balde
  for (let y = 12; y < 20; y++) for (let x = 2; x < 14; x++) {
    const tijolo = ((y - 12) % 3 === 0) || ((x + (Math.floor((y - 12) / 3) % 2) * 2) % 4 === 0);
    pc.p(x, y, tijolo ? pedra[0] : x < 6 ? pedra[2] : pedra[1]);
  }
  pc.r(3, 12, 10, 1, "#1a2a4a"); // água lá dentro
  if (estilo === "neve") for (let x = 2; x < 14; x++) if (h(x, 1, 40) < 0.7) pc.p(x, 12, "#ffffff");
  pc.contorno("#1a1018");
  return pc.c;
}

// ---------- Desfiladeiro e Reino ----------
function bau() { // baú de madeira escura com ferragens, cadeado dourado e uma caveira
  const pc = new Pincel(14, 11);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 14; x++) {
    const tampa = y < 5;
    let c = tampa ? (y === 0 ? "#6a2a1a" : "#4a1a12") : "#3a140e";
    if (x === 2 || x === 11) c = "#8a8a90"; // ferragens
    if (y === 4 || y === 5) c = "#2a0a08";
    pc.p(x, y, c);
  }
  pc.r(6, 4, 2, 3, "#ffcf3a"); pc.p(6, 6, "#a87a1a");
  pc.p(4, 2, "#e8dcc4"); pc.p(5, 2, "#e8dcc4"); pc.p(4, 1, "#e8dcc4"); pc.p(5, 1, "#e8dcc4"); // caveirinha
  pc.contorno("#0a0404");
  return pc.c;
}

function pilar(semente, quebrado) { // pilar de obsidiana com runas que acendem
  const hh = quebrado ? 13 : 22;
  const pc = new Pincel(10, hh + 1);
  const runas = [];
  for (let y = 0; y <= hh; y++) {
    const topo = quebrado ? Math.floor(h(y, 0, semente) * 3) : 0;
    for (let x = 1; x < 9; x++) {
      if (quebrado && y < 3 && x > 5 - topo) continue;
      const base = y > hh - 3;
      pc.p(x, y, base ? "#3a2a30" : x < 3 ? "#4a2e3a" : x > 6 ? "#140c12" : "#24141e");
    }
  }
  if (!quebrado) { pc.r(0, 0, 10, 2, "#3a2a30"); pc.r(0, hh - 2, 10, 3, "#3a2a30"); }
  for (let k = 0; k < 4; k++) {
    const y = 4 + k * 4;
    if (y > hh - 4) break;
    for (const [dx, dy] of [[4, 0], [5, 1], [4, 2], [3, 1]]) runas.push([dx, y + dy]);
  }
  if (quebrado) for (let i = 0; i < 4; i++) pc.p(Math.floor(h(i, 1, semente) * 10), hh - Math.floor(h(i, 2, semente) * 2), "#24141e");
  pc.contorno("#050306");
  pc.c.runas = runas;
  return pc.c;
}

function estatua() { // estátua de demônio com chifres, num pedestal
  const pc = new Pincel(14, 22);
  pc.r(1, 17, 12, 5, "#3a2a30"); pc.r(1, 17, 12, 1, "#5a4048");
  const corpo = ["...HH....HH...", "....H....H....", "....KKKKKK....", "...KLBBBBbK...", "...KBEBBEbK...", "...KBBBBBbK...",
    "....KBCCbK....", "..KKBBBBBbKK..", ".KLBBBBBBBBbK.", ".KBK.BBBBb.KbK", "..K..BBBBb..K.", ".....BbBbb....", ".....Bb.bb....",
    "....KKK.KKK..."];
  const cor = { H: "#5a4048", K: "#140c12", L: "#5a4048", B: "#3a2a30", b: "#24141e", E: "#24141e", C: "#140c12" };
  corpo.forEach((l, y) => [...l].forEach((ch, x) => { if (ch !== ".") pc.p(x, 3 + y, cor[ch]); }));
  pc.contorno("#050306");
  pc.c.runas = [[5, 7], [8, 7], [6, 19], [7, 19]]; // olhos e a runa do pedestal
  return pc.c;
}

function castelo() { // 112 x 124: duas torres, muralha com ameias, portão em arco e a varanda do Rei
  const W = 112, H = 124;
  const pc = new Pincel(W, H);
  const pedra = (x, y, base = 0) => {
    const fiada = Math.floor(y / 4), junta = (y % 4 === 0) || ((x + (fiada % 2) * 4) % 8 === 0);
    if (junta) return "#140a10";
    const r = h(x, y, 50);
    return r < 0.08 ? "#1e1018" : r > 0.94 ? "#4e3040" : base ? "#2e1a26" : "#3a2230";
  };
  // muralha do meio
  for (let y = 44; y < H; y++) for (let x = 14; x < W - 14; x++) pc.p(x, y, pedra(x, y));
  for (let x = 14; x < W - 14; x += 6) pc.r(x, 40, 4, 4, "#3a2230"); // ameias
  // torre de menagem (centro, mais alta)
  for (let y = 18; y < 50; y++) for (let x = 36; x < W - 36; x++) pc.p(x, y, pedra(x, y, 1));
  for (let x = 36; x < W - 36; x += 5) pc.r(x, 14, 3, 4, "#2e1a26");
  // torres dos lados
  for (const tx of [0, W - 26]) {
    for (let y = 22; y < H; y++) for (let x = tx; x < tx + 26; x++) pc.p(x, y, pedra(x, y, (x - tx) > 18 ? 1 : 0));
    // telhado pontudo vermelho-escuro com chifres
    for (let y = 0; y < 24; y++) {
      const meia = (y / 24) * 15;
      for (let x = Math.floor(tx + 13 - meia); x <= Math.ceil(tx + 13 + meia); x++) {
        pc.p(x, y, x < tx + 13 ? "#8a1a1a" : (y % 3 === 0 ? "#3a0808" : "#5e0e0e"));
      }
    }
    for (let i = 0; i < 6; i++) { pc.p(tx + 2 - i * 0.6, 20 - i, "#d8ccb4"); pc.p(tx + 24 + i * 0.6, 20 - i, "#d8ccb4"); } // chifres
  }
  // telhado da torre do meio
  for (let y = 0; y < 16; y++) {
    const meia = (y / 16) * 22;
    for (let x = Math.floor(W / 2 - meia); x <= Math.ceil(W / 2 + meia); x++) if (y > 2 || Math.abs(x - W / 2) < 2) {
      pc.p(x, y + 2, x < W / 2 ? "#8a1a1a" : "#5e0e0e");
    }
  }
  pc.r(W / 2 - 1, 0, 2, 3, "#ffcf3a"); // ponta dourada
  // portão em arco com grade
  const gx = W / 2 - 10, gy = 96;
  for (let y = gy; y < H; y++) for (let x = gx; x < gx + 20; x++) {
    const dx = x + 0.5 - W / 2, arco = y < gy + 10 && dx * dx + (y - gy - 10) ** 2 * 1.2 > 100;
    if (arco) continue;
    pc.p(x, y, (x - gx) % 4 === 1 || (y - gy) % 5 === 2 ? "#4a4048" : "#2a0606");
  }
  for (let y = gy - 3; y < gy + 1; y++) for (let x = gx - 2; x < gx + 22; x++) pc.p(x, y, "#4e3040");
  // estandartes vermelhos com o símbolo do chifre
  const janelas = [];
  for (const bx of [24, W - 30]) {
    pc.r(bx, 50, 6, 18, "#8a1a1a"); pc.r(bx, 50, 1, 18, "#b02a2a");
    for (let i = 0; i < 3; i++) pc.p(bx + 1 + i * 2, 68, "#8a1a1a");
    pc.p(bx + 2, 56, "#ffcf3a"); pc.p(bx + 3, 56, "#ffcf3a"); pc.p(bx + 1, 55, "#ffcf3a"); pc.p(bx + 4, 55, "#ffcf3a"); pc.p(bx + 2, 57, "#ffcf3a"); pc.p(bx + 3, 57, "#ffcf3a");
  }
  // janelas (o fogo dentro é animado pelo mapa)
  for (const [jx, jy] of [[11, 36], [11, 60], [W - 13, 36], [W - 13, 60], [44, 26], [W - 46, 26], [40, 52], [W - 42, 52]]) {
    pc.r(jx - 1, jy - 1, 4, 5, "#0a0408"); pc.r(jx, jy, 2, 3, "#5e1a0a");
    janelas.push([jx, jy]);
  }
  // varanda do Rei (no meio da torre, em cima do portão)
  const vx = W / 2, vy = 84;
  pc.r(vx - 12, vy, 24, 3, "#4e3040"); pc.r(vx - 12, vy, 24, 1, "#6e4a5a");
  for (let x = vx - 11; x < vx + 12; x += 3) pc.r(x, vy - 4, 1, 4, "#4e3040");
  pc.r(vx - 12, vy - 5, 24, 1, "#6e4a5a");
  pc.r(vx - 7, vy - 18, 14, 13, "#1a0a10"); // porta escura atrás do Rei
  for (let y = vy - 18; y < vy - 15; y++) for (let x = vx - 7; x < vx + 7; x++) if (Math.abs(x + 0.5 - vx) > 7 - (y - vy + 18) * 2.5) pc.p(x, y, "#3a2230");
  pc.contorno("#050306");
  pc.c.janelas = janelas;
  pc.c.varanda = { x: vx, y: vy - 5 }; // onde ficam os pés do Rei
  return pc.c;
}

// ---------- Parte 10 ----------
function cristal(cores, semente) { // aglomerado de cristais pontudos, com luz de um lado
  const pc = new Pincel(16, 22);
  const pontas = [[8, 2, 3.2], [4, 9, 2.4], [12, 8, 2.4], [6, 13, 1.8]];
  if (h(1, 1, semente) < 0.5) pontas.push([10, 12, 1.6]);
  for (const [cx, topo, larg] of pontas) {
    for (let y = topo; y < 22; y++) {
      const meia = Math.min(larg, (y - topo) * 0.9 + 0.5);
      for (let x = Math.floor(cx - meia); x <= Math.ceil(cx + meia); x++) {
        const luz = x < cx, aresta = Math.abs(x - cx) < 0.6;
        pc.p(x, y, aresta ? cores[3] : luz ? cores[2] : y > 18 ? cores[0] : cores[1]);
      }
    }
  }
  for (let x = 2; x < 14; x++) pc.p(x, 21, "#5c554e"); // base de pedra
  pc.contorno(cores[4]);
  pc.c.brilho = [7, 4];
  return pc.c;
}

function pararaios() { // pedra alta e pontuda, com a ponta escurecida pelos raios
  const pc = new Pincel(12, 30);
  for (let y = 0; y < 30; y++) {
    const meia = 0.8 + (y / 30) * 4.6 + Math.sin(y * 0.9) * 0.4;
    for (let x = Math.floor(6 - meia); x <= Math.ceil(6 + meia); x++) {
      const luz = x < 6;
      let c = y < 4 ? "#1a1e22" : luz ? "#64727e" : "#323b44";
      if (h(x, y, 60) < 0.08) c = "#48545e";
      if (y > 4 && Math.abs(x - 6 + Math.sin(y / 3)) < 0.5 && y % 7 < 4) c = "#9ad8e8"; // veio claro, marca de raio
      pc.p(x, y, c);
    }
  }
  pc.contorno("#0c1014");
  return pc.c;
}

function caverna() { // morro de pedra com a boca escura de uma caverna
  const pc = new Pincel(26, 20);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 26; x++) {
    const dx = (x - 13) / 13, dy = (y - 20) / 20;
    if (dx * dx + dy * dy > 1) continue;
    pc.p(x, y, x < 11 ? "#a8a094" : h(x, y, 61) < 0.1 ? "#5c564e" : "#827a70");
  }
  for (let y = 8; y < 20; y++) for (let x = 7; x < 19; x++) {
    const dx = (x + 0.5 - 13) / 6, dy = (y - 20) / 12;
    if (dx * dx + dy * dy <= 1) pc.p(x, y, dx * dx + dy * dy > 0.7 ? "#1a1612" : "#050404");
  }
  for (const [x, y] of [[9, 11], [16, 12], [12, 9]]) pc.p(x, y, "#3a3630"); // pontinhas de estalactite
  pc.contorno("#1a1612");
  return pc.c;
}

// ---------- Centros de cura no estilo de cada lugar (Parte 10) ----------
// Todos têm a placa branca com a cruz vermelha, para o jogador reconhecer de longe.
function cruz(pc, x, y) {
  pc.r(x, y, 7, 7, "#3a2a2a"); pc.r(x + 1, y + 1, 5, 5, "#ffffff");
  pc.r(x + 3, y + 2, 1, 3, "#e02a2a"); pc.r(x + 2, y + 3, 3, 1, "#e02a2a");
}

function curaVulcao() { // abrigo de pedra vulcânica encostado na rocha, telhado de metal e luz verde de cura
  const pc = new Pincel(22, 20);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 22; x++) { // rocha atrás
    const d = ((x - 11) / 11) ** 2 + ((y - 12) / 12) ** 2;
    if (d < 1) pc.p(x, y, x < 9 ? "#5a4136" : h(x, y, 70) < 0.12 ? "#2a1c19" : "#43352f");
  }
  for (let y = 8; y < 20; y++) for (let x = 3; x < 19; x++) { // paredes de tijolo de basalto
    const fiada = Math.floor((y - 8) / 3), junta = (y - 8) % 3 === 0 || ((x + fiada * 2) % 5 === 0);
    pc.p(x, y, junta ? "#1a100e" : x < 7 ? "#6a5146" : "#4a332c");
  }
  for (let x = 1; x < 21; x++) { pc.p(x, 7, "#7a828e"); pc.p(x, 8, "#4a4e56"); if (x % 4 === 1) pc.p(x, 7, "#c8ccd4"); } // telhado de metal
  pc.r(8, 13, 6, 7, "#1a3a2a"); pc.r(9, 14, 4, 6, "#4ad8a0"); pc.r(9, 14, 4, 1, "#c8ffe8"); // porta com luz verde
  cruz(pc, 13, 1);
  pc.r(15, 17, 4, 3, "#5a5e66"); pc.r(16, 17, 2, 1, "#5ab8f0"); // bacia de água fria
  pc.contorno("#0a0605");
  pc.c.luz = [[10, 15], [11, 16], [10, 17]];
  return pc.c;
}

function curaNeve() { // cabana de toras com neve no telhado
  const pc = new Pincel(20, 20);
  for (let y = 9; y < 20; y++) for (let x = 2; x < 18; x++) { const t = (y - 9) % 3; pc.p(x, y, t === 0 ? "#4a2a14" : t === 1 ? "#8a5a30" : "#6e4422"); }
  for (let y = 0; y < 10; y++) {
    const meia = (y / 10) * 10 + 1;
    for (let x = Math.floor(10 - meia); x <= Math.ceil(9 + meia); x++) pc.p(x, y, y < 6 || h(x, y, 71) < 0.3 ? (x < 10 ? "#ffffff" : "#d6e6f2") : "#7a4a24");
  }
  for (let x = 1; x < 19; x += 3) pc.p(x, 10, "#d8f0ff");
  pc.r(7, 13, 5, 7, "#3a2010"); pc.r(8, 14, 3, 6, "#7a4a24"); pc.p(10, 16, "#ffd84a");
  cruz(pc, 12, 11);
  pc.contorno("#1a1018");
  return pc.c;
}

function curaMusgo() { // casa de madeira escura com telhado de musgo e lanterna
  const pc = new Pincel(20, 20);
  for (let y = 9; y < 20; y++) for (let x = 2; x < 18; x++) pc.p(x, y, x % 4 === 0 ? "#2a180c" : "#4e3220");
  for (let y = 0; y < 10; y++) {
    const meia = (y / 10) * 10 + 1;
    for (let x = Math.floor(10 - meia); x <= Math.ceil(9 + meia); x++) pc.p(x, y, (y + x) % 3 ? (x < 10 ? "#4a7a38" : "#2f5a2a") : "#6a9a44");
  }
  pc.r(7, 13, 5, 7, "#1a0e06"); pc.r(8, 14, 3, 6, "#5a361c");
  cruz(pc, 12, 11);
  pc.r(3, 11, 1, 2, "#2a180c"); pc.r(2, 13, 3, 3, "#ffcf5c"); pc.p(3, 14, "#fff6c8"); // lanterna
  pc.contorno("#0a0806");
  return pc.c;
}

function curaAreia() { // casa de adobe com toldo listrado e a cruz pintada na parede
  const pc = new Pincel(20, 19);
  for (let y = 4; y < 19; y++) for (let x = 2; x < 18; x++) pc.p(x, y, x < 5 ? "#e8c890" : h(x, y, 72) < 0.06 ? "#b08050" : "#d8b07a");
  pc.r(1, 2, 18, 3, "#c09058"); pc.r(1, 2, 18, 1, "#f0d8a8");
  pc.r(7, 12, 6, 7, "#3a2410");
  for (let x = 5; x < 15; x++) for (let y = 9; y < 11; y++) pc.p(x, y, Math.floor((x - 5) / 2) % 2 ? "#ffffff" : "#d8343a");
  cruz(pc, 6, 2);
  pc.contorno("#3a2410");
  return pc.c;
}

function curaPalafita() { // cabana de madeira sobre palafitas, com telhado de palha
  const pc = new Pincel(22, 22);
  for (const x of [4, 9, 13, 17]) pc.r(x, 15, 1, 7, "#5a3418"); // estacas
  pc.r(2, 14, 18, 2, "#8a5a2b"); pc.r(2, 14, 18, 1, "#c08a4c"); // plataforma
  for (let y = 7; y < 14; y++) for (let x = 4; x < 18; x++) pc.p(x, y, x % 3 === 0 ? "#6b4420" : "#a06a34");
  for (let y = 0; y < 8; y++) {
    const meia = (y / 8) * 11 + 1;
    for (let x = Math.floor(11 - meia); x <= Math.ceil(10 + meia); x++) pc.p(x, y, (x + y) % 2 ? "#d8b05a" : "#b08a3a");
  }
  pc.r(9, 10, 4, 4, "#3a2010");
  cruz(pc, 13, 7);
  for (let x = 9; x < 13; x++) pc.p(x, 16 + (x % 2), "#8a5a2b"); // escadinha
  pc.contorno("#2a1608");
  return pc.c;
}

function curaPlanalto() { // abrigo baixo de ardósia com um para-raios de metal no telhado
  const pc = new Pincel(20, 26);
  pc.r(14, 0, 1, 10, "#a8b0bc"); pc.r(13, 0, 3, 1, "#d8e0ea"); pc.p(14, 0, "#ffffff"); // para-raios
  for (let y = 12; y < 26; y++) for (let x = 2; x < 18; x++) {
    const junta = (y - 12) % 4 === 0 || ((x + Math.floor((y - 12) / 4) * 3) % 6 === 0);
    pc.p(x, y, junta ? "#1c2228" : x < 6 ? "#64727e" : "#48545e");
  }
  for (let y = 8; y < 13; y++) for (let x = 1 + (12 - y); x < 19 - (12 - y); x++) pc.p(x, y, x < 10 ? "#5a6470" : "#3a424c"); // telhado baixo
  pc.r(7, 18, 5, 8, "#12161a"); pc.r(8, 19, 3, 7, "#2a3440"); pc.p(10, 22, "#9ad8e8");
  cruz(pc, 12, 14);
  pc.contorno("#0c1014");
  pc.c.ponta = [14, 0];
  return pc.c;
}

function curaEspiritual() { // santuário de madeira clara com lanternas de chama azul
  const pc = new Pincel(24, 22);
  for (let x = 0; x < 24; x++) { pc.p(x, 3, x < 12 ? "#c84a5a" : "#9a3040"); pc.p(x, 4, "#7a2030"); } // viga de cima curvada
  pc.p(0, 2, "#c84a5a"); pc.p(23, 2, "#9a3040");
  for (let y = 5; y < 10; y++) for (let x = 2 + (y - 5); x < 22 - (y - 5); x++) pc.p(x, y, x < 12 ? "#4a5a7a" : "#323e58"); // telhado
  for (let y = 10; y < 21; y++) for (let x = 4; x < 20; x++) pc.p(x, y, x % 5 === 0 ? "#a88a6a" : "#d8c8a8");
  pc.r(3, 20, 18, 2, "#8a7a6a");
  pc.r(9, 13, 6, 7, "#2a2840"); pc.r(10, 14, 4, 6, "#4a4a7a");
  cruz(pc, 15, 11);
  for (const lx of [1, 21]) { pc.r(lx, 12, 2, 1, "#3a2a20"); pc.r(lx, 13, 2, 3, "#7af0ff"); pc.r(lx, 16, 2, 1, "#3a2a20"); } // lanternas
  pc.contorno("#141428");
  pc.c.lanternas = [[1, 13], [21, 13]];
  return pc.c;
}

function curaRochedo() { // refúgio escavado na rocha, com cristais na entrada
  const pc = new Pincel(24, 20);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) {
    const d = ((x - 12) / 12) ** 2 + ((y - 20) / 20) ** 2;
    if (d <= 1) pc.p(x, y, x < 10 ? "#a8a094" : h(x, y, 73) < 0.1 ? "#5c564e" : "#827a70");
  }
  for (let y = 9; y < 20; y++) for (let x = 8; x < 16; x++) {
    const d = ((x + 0.5 - 12) / 4) ** 2 + ((y - 20) / 11) ** 2;
    if (d <= 1) pc.p(x, y, "#c8a070"); // porta de madeira no arco
  }
  pc.r(11, 12, 2, 8, "#8a6a40");
  for (const [x, cor] of [[4, "#8af0ff"], [19, "#c88aff"]]) { for (let y = 13; y < 20; y++) { const m = Math.floor((y - 13) / 2); pc.r(x - m, y, 1 + m * 2, 1, cor); } pc.p(x, 13, "#ffffff"); }
  cruz(pc, 9, 2);
  pc.contorno("#2a2620");
  return pc.c;
}

function curaFogo() { // posto de pedra com um fosso de água correndo em volta
  const pc = new Pincel(22, 22);
  for (let y = 4; y < 18; y++) for (let x = 3; x < 19; x++) {
    const junta = (y - 4) % 3 === 0 || ((x + Math.floor((y - 4) / 3) * 2) % 5 === 0);
    pc.p(x, y, junta ? "#2a1c18" : x < 7 ? "#9c8a80" : "#6e5c54");
  }
  for (let x = 2; x < 20; x += 3) pc.r(x, 2, 2, 2, "#6e5c54"); // ameias
  pc.r(2, 4, 18, 1, "#4a3a34");
  pc.r(8, 11, 6, 7, "#1a1210"); pc.r(9, 12, 4, 6, "#3a6ab0");
  cruz(pc, 12, 5);
  pc.r(0, 18, 22, 3, "#2a6ab0"); pc.r(0, 18, 22, 1, "#8ac8ff"); // água correndo na frente
  pc.r(9, 18, 4, 3, "#8a7a6a"); // passarela de pedra
  pc.contorno("#140c0a");
  pc.c.agua = { x: 0, y: 19, w: 22 };
  return pc.c;
}

export function criarConstrucoes() {
  return {
    casaNeve: casaNeve(), casaMusgo: casaMusgo(), casaAreia: casaAreia(),
    casaPalha: casaPalha(), casaTelha: casaTelha(), casaBrasa: casaBrasa(), casaCachoeira: casaCachoeira(), casaTrovao: casaTrovao(), casaCristal: casaCristal(),
    poco: poco("pedra"), pocoNeve: poco("neve"), pocoAreia: poco("areia"),
    bau: bau(),
    ruinasD: [pilar(1, false), pilar(2, true), estatua(), pilar(3, false)],
    castelo: castelo(),
    cristais: [
      cristal(["#1a6a8a", "#2aa8d0", "#8af0ff", "#e8ffff", "#0a2a3a"], 1),
      cristal(["#5a2a8a", "#8a4ad0", "#c8a0ff", "#f4e8ff", "#200a3a"], 2),
      cristal(["#8a2a5a", "#d04a8a", "#ffa0d0", "#ffe8f4", "#3a0a20"], 3),
      cristal(["#2a7a4a", "#3ac878", "#9affc0", "#e8fff0", "#0a3018"], 4),
    ],
    pararaios: pararaios(),
    curas: { vulcao: curaVulcao(), neve: curaNeve(), musgo: curaMusgo(), areia: curaAreia(), palafita: curaPalafita(),
      planalto: curaPlanalto(), espiritual: curaEspiritual(), rochedo: curaRochedo(), fogo: curaFogo() },
    caverna: caverna(),
  };
}
