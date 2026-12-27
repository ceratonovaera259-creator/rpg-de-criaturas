// Beta 3.0: moradores das vilas (quem dá as missões), os fósseis do deserto e o
// "!"/"?" em cima da cabeça de quem tem missão. Tudo desenhado em pixel art (14×20).

import { pintarGente } from "./gente.js";

const T = 16;
const BASE = [
  "....KKKKKK....",
  "...KHHHHHHK...",
  "..KHHHHHHHHK..",
  "..KHSSSSSSHK..",
  "..KSSSSSSSSK..",
  "..KSSKSSKSSK..",
  "..KSSSSSSSSK..",
  "...KSSMMSSK...",
  "....KSSSSK....",
  "..KKCCCCCCKK..",
  ".KCCCCLLCCCCK.",
  "KCKCCCLLCCCKCK",
  "KCKCCCLLCCCKCK",
  "KSKCCCCCCCCKSK",
  ".K.KAAAAAAK.K.",
  "...KPPPPPPK...",
  "...KPPKKPPK...",
  "...KPPKKPPK...",
  "...KBBKKBBK...",
  "....KK..KK....",
];
const troca = (linhas, mapa) => linhas.map((l, i) => mapa[i] ?? l);

// cada morador: cores (letras do desenho) e linhas que mudam (chapéu, óculos, capuz...)
const VISUAIS = {
  biologo: {
    cores: { H: "#6a4a2c", S: "#f1c9a5", C: "#5a8a3a", L: "#f0eee0", A: "#3a2a1a", P: "#b89a6a", B: "#4a3424", G: "#2a2a30", g: "#bfe0f0" },
    linhas: { 0: "...KKKKKKKK...", 1: "..KHHHHHHHHK..", 4: "..KSGGGGGGSK..", 5: "..KSgKggKgSK.." },
  },
  biologa: {
    cores: { H: "#c0503a", F: "#f4f0e6", S: "#e8b896", C: "#c0503a", L: "#3a2a2a", A: "#8a3020", P: "#3a3a4a", B: "#6a4a2c" },
    linhas: { 0: "...KKKKKKKK...", 1: "..KFFFFFFFFK..", 2: ".KFHHHHHHHHFK.", 3: ".KFHSSSSSSHFK.", 4: "..KFSSSSSSFK..", 9: ".KKFFCCCCFFKK." },
  },
  arqueologo: {
    cores: { T: "#a07a44", t: "#6a4a24", H: "#9a9a9a", S: "#d8a47a", C: "#c8b080", L: "#8a6a3a", A: "#5a3a1a", P: "#7a6a4a", B: "#4a3424" },
    linhas: { 0: "...KKKKKKKK...", 1: "..KTTTTTTTTK..", 2: "KKttttttttttKK", 3: "..KHSSSSSSHK..", 7: "...KSHHHHSK..." },
  },
  curandeira: {
    cores: { H: "#f2ece0", h: "#3a2418", S: "#c68a5e", C: "#f2ece0", L: "#c84a4a", A: "#c84a4a", P: "#e4ddcc", B: "#8a6a44" },
    linhas: { 3: "..KHhSSSShHK..", 15: "..KPPPPPPPPK..", 16: "..KPPPPPPPPK..", 17: "..KPPPPPPPPK..", 18: "...KBBKKBBK..." },
  },
  morador: {
    cores: { H: "#3a6ab0", R: "#e0e0f0", S: "#f1c9a5", C: "#7a5a3a", L: "#c83a3a", A: "#4a3424", P: "#3a3a4a", B: "#2a2a30" },
    linhas: { 0: "......KK......", 1: "....KKRRKK....", 2: "..KHHHHHHHHK..", 8: "...KLLLLLLK...", 9: "..KKLLCCCCKK.." },
  },
};
Object.assign(VISUAIS, {
  fazendeira: { // chapéu de palha, trança ruiva e jardineira
    cores: { T: "#e4c060", t: "#b88a34", H: "#b8562c", S: "#f1c9a5", C: "#4a7ab8", L: "#f0eee0", A: "#3a5a8a", P: "#3a5a8a", B: "#6a4a2c" },
    linhas: { 0: "....KKKKKK....", 1: "...KTTTTTTK...", 2: "KKttttttttttKK", 3: "..KHSSSSSSHK..", 9: "..KHLCCCCLHK..", 10: ".KLHCLLLLCHLK.", 11: "KLKCCCCCCCCKLK", 12: "KLKCCCCCCCCKLK" },
  },
  menino: { // criança: mais baixinho, de boné
    base: ["", "", "", "", "....KKKKKK....", "...KRRRRRRK...", "..KRRRRRRRRKK.", "..KSHSSSSHSK..", "..KSSKSSKSSK..", "..KSSSSSSSSK..", "...KSSMMSSK...", "...KCCCCCCK...",
      "..KCCLLLLCCK..", "..KSCCCCCCSK..", "..KKCCCCCCKK..", "...KPPPPPPK...", "...KPPKKPPK...", "...KSSKKSSK...", "...KBBKKBBK...", "....KK..KK...."].map((l) => l || ".".repeat(14)),
    cores: { R: "#d8402c", H: "#4a2e18", S: "#c68a5e", C: "#ffd23a", L: "#e88a1a", P: "#3a5a3a", B: "#e8e8f0" }, linhas: {}, olhos: 8,
  },
  ferreiro: { // careca, barba grande e avental de couro
    cores: { H: "#d8a47a", S: "#d8a47a", G: "#4a2a1a", C: "#8a3a2a", L: "#5a3a22", A: "#3a2616", P: "#3a3036", B: "#1e1a1c" },
    linhas: { 6: "..KGSSSSSSGK..", 7: "..KGGGMMGGGK..", 8: "...KGGGGGGK...", 10: ".KCCLLLLLLCCK.", 11: "KSKCLLLLLLCKSK", 12: "KSKCLLLLLLCKSK", 13: "KSKCLLLLLLCKSK" },
  },
  vulcanologa: { // capuz prateado contra o calor
    cores: { F: "#c8ccd4", H: "#2a1a18", S: "#a8704a", C: "#c8ccd4", L: "#e8601e", A: "#8a8e98", P: "#9a9ea8", B: "#3a2a26" },
    linhas: { 0: "...KKKKKKKK...", 1: "..KFFFFFFFFK..", 2: ".KFFFFFFFFFFK.", 3: ".KFHSSSSSSHFK.", 4: ".KFSSSSSSSSFK.", 5: ".KFSKSSSSKSFK.", 6: ".KFSSSSSSSSFK." },
  },
  pescador: { // chapéu de folha de palmeira e camisa aberta
    cores: { T: "#5fa044", t: "#3a7a2c", H: "#2a1a10", S: "#a8704a", C: "#e8e4d4", L: "#a8704a", A: "#2a6a9a", P: "#2a6a9a", B: "#a8704a" },
    linhas: { 0: "......KK......", 1: "....KKTTKK....", 2: "..KKTTTTTTKK..", 3: "KKttttttttttKK" },
  },
  botanica: { // cabelo preso com flor e óculos
    cores: { H: "#1f1a24", F: "#ff5a8a", S: "#8a5a3c", C: "#3f8f34", L: "#d8e8a0", A: "#2a6a24", P: "#c8b080", B: "#5a3a1a", G: "#e8d070", g: "#e8f8ff" },
    linhas: { 0: ".....KKKK.....", 1: "...KKHHHHKK...", 2: "..KFFHHHHHHK..", 3: "..KFFSSSSSHK..", 4: "..KSGGGGGGSK..", 5: "..KSgKggKgSK.." },
  },
  inventora: { // óculos de solda na testa e jaleco amarelo
    cores: { H: "#8a5ac8", S: "#f1c9a5", C: "#e8b82a", L: "#3a3a4a", A: "#3a3a4a", P: "#4a4a5e", B: "#1e1e28", G: "#2a2a30", g: "#7af0ff" },
    linhas: { 2: "..KGggGGggGK..", 3: "..KHGGSSGGHK..", 7: "..KHSSMMSSHK.." },
  },
  vigia: { // capa de chuva azul-escura com capuz
    cores: { F: "#2a4a78", H: "#c8c8d0", S: "#d8a47a", C: "#2a4a78", L: "#ffe85a", A: "#1c3252", P: "#2a2a38", B: "#1a1a22" },
    linhas: { 0: "....KKKKKK....", 1: "...KFFFFFFK...", 2: "..KFFFFFFFFK..", 3: "..KFSSSSSSFK..", 4: "..KFSSSSSSFK..", 5: "..KFSKSSKSFK..", 6: "..KFSSSSSSFK..", 7: "..KFHHHHHHFK.." },
  },
  minerador: { // capacete com lanterna
    cores: { T: "#e8a82a", t: "#b87a1a", l: "#fff6c8", H: "#5a3a22", S: "#e8b896", C: "#7a6a5a", L: "#4a4038", A: "#3a2a1a", P: "#4a5a7a", B: "#2a2420" },
    linhas: { 1: "...KTTllTTK...", 2: "..KTTTllTTTK..", 3: "..KttttttttK..", 7: "...KHHMMHHK..." },
  },
  geologa: { // cabelo curto prateado e colete roxo
    cores: { H: "#c8c4d8", S: "#c68a5e", C: "#7a5aa8", L: "#e8e4f4", A: "#4a3a6a", P: "#6a6258", B: "#4a3a2a" },
    linhas: { 3: "..KHHSSSSHHK..", 4: "..KHSSSSSSSK.." },
  },
});
const PALETA_FIXA = { K: "#1f1a24", M: "#a04a4a", ".": null };

const cacheSpr = new Map();
export function spriteMorador(visual, piscando) { return sprite(visual, piscando); }
function sprite(visual, piscando) {
  const chave = visual + piscando;
  if (cacheSpr.has(chave)) return cacheSpr.get(chave);
  const v = VISUAIS[visual] || VISUAIS.morador;
  let linhas = troca(v.base || BASE, v.linhas);
  if (piscando) linhas = linhas.map((l, i) => (i === (v.olhos || 5) ? l.replace(/(?<=[SGg])K(?=[SGg])/g, (m) => "S") : l));
  const c = document.createElement("canvas");
  c.width = 14; c.height = 20;
  const g = c.getContext("2d");
  linhas.forEach((l, y) => [...l].forEach((ch, x) => {
    const cor = v.cores[ch] ?? PALETA_FIXA[ch];
    if (!cor) return;
    g.fillStyle = cor; g.fillRect(x, y, 1, 1);
  }));
  cacheSpr.set(chave, c);
  return c;
}

// retrato grande para a caixa de diálogo: do peito para cima, no traço fino
export function desenharRetrato(canvas, visual) {
  const g = canvas.getContext("2d"), { w, h: alt, cores } = pintarGente(visual), c = document.createElement("canvas");
  c.width = w; c.height = alt;
  c.getContext("2d").putImageData(new ImageData(cores, w, alt), 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.imageSmoothingEnabled = false;
  const e = Math.max(1, Math.floor(canvas.width / 42)), topo = visual === "menino" ? 24 : 0;
  g.drawImage(c, Math.floor((canvas.width - w * e) / 2), 4 - topo * e, w * e, alt * e);
}

export class Moradores {
  constructor(mapa, dados) {
    this.m = mapa;
    this.npcs = dados.npcs;
    this.missoes = dados.missoes;
    mapa.moradoresEm(Object.values(dados.npcs)); // as árvores perto deles ficam menores
    // os 3 da missão + os do Grande Deserto (Parte 13), sempre nessa ordem (o save guarda "fossil:N")
    this.fosseis = [...(dados.fosseis || []), ...(mapa.m.fosseis || [])];
    mapa.gente = Object.values(dados.npcs); mapa.ossadas = this.fosseis; // o pintor deixa os desenhos finos prontos antes
    this.estado = null;
    this.visitante = null; // quem vem até o jogador (ex.: o Arqueólogo com o antídoto)
  }

  // "!" = tem missão nova; "?" = dá para entregar; "…" = missão em andamento
  marca(id) {
    const e = this.estado;
    if (!e) return null;
    const ms = e.missoes || {};
    let marca = null;
    for (const m of this.missoes) {
      const reg = ms[m.id];
      if (reg?.estado === "ativa" && (m.entrega || m.npc) === id) {
        if (this.pronta(m, reg)) return "?";
        marca = "…";
      }
      if (!reg && m.npc === id && (!m.requer || ms[m.requer]?.estado === "concluida")) marca ??= "!";
    }
    return marca;
  }
  pronta(m, reg) {
    const todos = [...this.estado.time, ...this.estado.caixa];
    return m.objetivos.every((o) => o.tipo === "foto" ? (reg.fotos?.[o.alvo] || 0) >= o.qtd
      : o.tipo === "derrotar" ? (reg.derrotas?.[o.especie] || 0) >= o.qtd
      : o.tipo === "visitar" ? !!reg.visitas?.includes(o.lugar)
      : todos.filter((c) => c.especie === o.especie).length >= o.qtd);
  }

  em(x, y) { return Object.values(this.npcs).some((n) => n.x === x && n.y === y); }

  // morador a até 1 tile do jogador (para o botão de conversar)
  perto(pos) {
    let melhor = null, dm = Infinity;
    for (const [id, n] of Object.entries(this.npcs)) {
      const d = Math.max(Math.abs(n.x - pos.x), Math.abs(n.y - pos.y));
      if (d <= 1 && d < dm) { dm = d; melhor = id; }
    }
    return melhor;
  }

  fosseisPerto(pos, raio = 4) {
    return this.fosseis.map((f, i) => [f, i]).filter(([f]) => Math.hypot(f.x - pos.x, f.y - pos.y) <= raio).map(([, i]) => `fossil:${i}`);
  }
  marcado(i) {
    const reg = this.estado?.missoes?.areias_fosseis;
    return reg?.estado === "concluida" || reg?.fosseis?.includes(`fossil:${i}`);
  }

  desenharLinha(linha, t) {
    // quem foi visitar o jogador não fica parado na vila ao mesmo tempo
    this.porLinha ??= Object.entries(this.npcs).reduce((m, [id, n]) => m.set(n.y, [...(m.get(n.y) || []), { id, ...n }]), new Map());
    const lista = [...(this.porLinha.get(linha) || [])];
    if (this.visitante) lista.push(this.visitante);
    for (const n of lista) {
      if (n.id && n.id === this.visitante?.npc) continue;
      if (n.y !== linha) continue;
      const x = n.x * T + 1, y = n.y * T + T - 20;
      const piscando = Math.sin(t * 1.7 + n.x) > 0.97;
      const ctx = this.m.ctx;
      ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; this.m.px(x + 2, y + 19, 10, 2); ctx.globalAlpha = 1;
      const f = this.m.finos.pegar(`gente-${n.visual}${piscando ? "*" : ""}`) || this.m.finos.prontos.get("gente-" + n.visual);
      if (f) ctx.drawImage(f.img, x * 3 + 21 - f.img.width / 2, y * 3 + 60 - f.img.height + 2);
      else ctx.drawImage(sprite(n.visual, piscando), x * 3, y * 3, 14 * 3, 20 * 3);
      const marca = n.id && this.marca(n.id);
      if (marca) this.balao(x + 7, y - (f ? (n.visual === "menino" ? 5 : 11) : 4) + Math.round(Math.sin(t * 3) * 1), marca);
    }
  }
  balao(cx, y, marca) {
    const ctx = this.m.ctx, px = (a, b, w = 1, h = 1) => this.m.px(a, b, w, h);
    const cor = marca === "!" ? "#ffd23a" : marca === "?" ? "#7aff8a" : "#c8c8d8";
    ctx.fillStyle = "#1f1a24"; px(cx - 3, y - 8, 7, 9);
    ctx.fillStyle = cor; px(cx - 2, y - 7, 5, 7);
    ctx.fillStyle = "#1f1a24";
    if (marca === "!") { px(cx, y - 6, 1, 3); px(cx, y - 2); }
    else if (marca === "?") { px(cx - 1, y - 6, 3, 1); px(cx + 1, y - 5); px(cx, y - 4); px(cx, y - 2); }
    else { px(cx - 1, y - 3); px(cx, y - 3); px(cx + 1, y - 3); }
  }

  // ---------- Fósseis gigantes saindo da areia ----------
  desenharChao(t) {
    const v = this.m.cam;
    this.fosseis.forEach((f, i) => {
      const cx = f.x * T + 8, cy = f.y * T + 10;
      if (cx < v.x - 64 || cx > v.x + v.w + 64 || cy < v.y - 64 || cy > v.y + v.h + 64) return;
      const o = this.m.finos.pegar(`fossil${f.enterrado ? "E" : ""}-${f.tipo}`);
      if (o) this.m.ctx.drawImage(o.img, (cx - o.cx) * 3, (cy - o.cy) * 3);
      else this.osso(f.tipo, cx, cy, f.enterrado);
      if (this.marcado(i)) this.bandeira(cx + 18, cy - 4, t);
    });
  }
  osso(tipo, cx, cy, enterrado = false) {
    const ctx = this.m.ctx, px = (a, b, w = 1, h = 1) => this.m.px(Math.round(a), Math.round(b), w, h);
    const OSSO = "#efe4c8", SOMBRA = "#b8a47e", FUNDO = "#c9a45e";
    ctx.fillStyle = FUNDO; // areia remexida em volta
    for (let dy = -7; dy <= 7; dy++) { const w = Math.round(30 * Math.sqrt(1 - (dy / 8) ** 2)); px(cx - w, cy + dy, w * 2, 1); }
    if (enterrado) { // quase todo debaixo da areia: só umas pontas aparecendo (mais difícil de achar)
      ctx.fillStyle = "#dcbc78";
      for (let dy = -5; dy <= 5; dy++) { const w = Math.round(24 * Math.sqrt(1 - (dy / 6) ** 2)); px(cx - w, cy + dy, w * 2, 1); }
      ctx.fillStyle = "#c9a45e"; for (let k = 0; k < 5; k++) px(cx - 20 + k * 9, cy + (k % 2 ? 2 : -2), 6, 1); // ondinhas de areia
      const pontas = { costelas: [[-12, 0], [-6, -1], [0, -2], [6, -1], [12, 0]], cranio: [[-4, -1], [2, -2], [8, 0]], espinha: [[-14, 1], [-8, 0], [-2, 1], [4, 0], [10, 1]],
        presa: [[-6, 0]], asa: [[-10, 0], [-3, -1], [4, -1], [11, 0]], cauda: [[-12, 1], [-6, 0], [0, 1], [6, 0], [12, 1]] }[tipo] || [[0, 0]];
      for (const [dx, dy] of pontas) {
        const hgt = tipo === "presa" ? 9 : tipo === "cranio" ? 3 : 4;
        ctx.fillStyle = SOMBRA; px(cx + dx + 1, cy + dy - hgt + 1, 2, hgt);
        ctx.fillStyle = OSSO; px(cx + dx, cy + dy - hgt, 2, hgt);
        if (tipo === "presa") for (let s = 0; s < 6; s++) px(cx + dx + 2 + s, cy + dy - hgt - Math.round(s * 0.5), 2, 1);
      }
      if (tipo === "cranio") { ctx.fillStyle = OSSO; px(cx - 6, cy - 3, 14, 3); ctx.fillStyle = "#3a2a1a"; px(cx - 2, cy - 3, 3, 2); }
      return;
    }
    if (tipo === "presa") { // presa gigante curvada saindo da areia
      for (let s = 0; s < 22; s++) {
        const x = cx - 10 + s, y = cy - Math.round(Math.sin((s / 22) * 2.4) * 16), w = Math.max(1, 4 - Math.floor(s / 6));
        ctx.fillStyle = SOMBRA; px(x, y + w, 1, 1);
        ctx.fillStyle = OSSO; px(x, y, 1, w);
      }
      ctx.fillStyle = FUNDO; px(cx - 14, cy, 8, 2);
      return;
    }
    if (tipo === "asa") { // ossos da asa de um dragão antigo, abertos como um leque
      ctx.fillStyle = SOMBRA; px(cx - 16, cy + 1, 10, 2);
      ctx.fillStyle = OSSO; px(cx - 16, cy, 10, 2);
      for (let k = 0; k < 5; k++) {
        const ang = -2.6 + k * 0.42;
        for (let s = 0; s < 18; s++) { ctx.fillStyle = s > 15 ? SOMBRA : OSSO; px(cx - 8 + Math.cos(ang) * s * -1.1, cy + Math.sin(ang) * s * 0.8, 1, 1); }
      }
      return;
    }
    if (tipo === "cauda") { // cauda comprida, as vértebras diminuindo até a ponta
      for (let k = 0; k < 14; k++) {
        const x = cx - 24 + k * 4, y = cy + Math.round(Math.sin(k * 0.5) * 4), w = Math.max(1, 4 - Math.floor(k / 4));
        ctx.fillStyle = SOMBRA; px(x, y + 1, w, w);
        ctx.fillStyle = OSSO; px(x, y, w, w); if (k % 2 === 0) px(x + 1, y - 2, 1, 2);
      }
      return;
    }
    if (tipo === "costelas") {
      ctx.fillStyle = SOMBRA; px(cx - 22, cy + 1, 44, 2);
      ctx.fillStyle = OSSO; px(cx - 22, cy, 44, 2);
      for (let k = 0; k < 7; k++) {
        const x = cx - 18 + k * 6, h = 12 - Math.abs(k - 3) * 2;
        for (let s = 0; s < h; s++) { ctx.fillStyle = s === 0 ? SOMBRA : OSSO; px(x + Math.round(Math.sin((s / h) * 1.6) * 3), cy - s, 2, 1); }
      }
    } else if (tipo === "cranio") {
      ctx.fillStyle = SOMBRA; px(cx - 14, cy - 6, 26, 10);
      ctx.fillStyle = OSSO; px(cx - 13, cy - 8, 24, 10); px(cx - 18, cy - 4, 6, 6); px(cx + 9, cy - 3, 8, 4);
      ctx.fillStyle = "#3a2a1a"; px(cx - 6, cy - 6, 4, 3); px(cx + 2, cy - 6, 3, 3); px(cx + 10, cy - 1, 6, 1);
      ctx.fillStyle = OSSO; for (let k = 0; k < 4; k++) px(cx + 10 + k * 2, cy, 1, 2); // dentes
      ctx.fillStyle = OSSO; for (let s = 0; s < 9; s++) px(cx - 12 - s, cy - 9 - Math.round(s * 0.6), 2, 1); // chifre
    } else {
      for (let k = 0; k < 11; k++) {
        const x = cx - 26 + k * 5, y = cy + Math.round(Math.sin(k * 0.6) * 3);
        ctx.fillStyle = SOMBRA; px(x, y + 1, 4, 3);
        ctx.fillStyle = OSSO; px(x, y, 4, 3); px(x + 1, y - 3 - (k % 2) * 2, 2, 3);
      }
    }
  }
  bandeira(x, y, t) {
    const ctx = this.m.ctx, px = (a, b, w = 1, h = 1) => this.m.px(Math.round(a), Math.round(b), w, h);
    ctx.fillStyle = "#5a3a1a"; px(x, y - 14, 1, 15);
    const o = Math.floor(t * 4) % 2;
    ctx.fillStyle = "#e03a3a"; px(x + 1, y - 14, 6, 2); px(x + 1, y - 12, 5 + o, 2); px(x + 1, y - 10, 4, 1);
  }
}
