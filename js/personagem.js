// Yanjiro Nogmoto Korotsume, capitão dos Bestiais.
// 1,98 m e 150 kg de músculo, cabelo branco em chama com pontas duplas (vermelho, amarelo, roxo e preto), olhos amarelo
// brilhante, cicatriz do abdômen até o lado esquerdo do pescoço, brincos na orelha direita, calça preta fosca, laço de
// capitão laranja e zori. ISSO NÃO MUDA: é a identidade dele. O sobretudo (tecla C) é uma camada por cima.
//
// O desenho é montado por formas (músculo, pano, mecha) e vira pixel art com pixels finos: 1 ponto = 1 pixel da tela
// (o mundo usa blocos de 3). Assim ele respira, anda e mexe o cabelo sem precisar de uma folha de quadros.
// Medidas: x = 0 é o meio do corpo, y = 0 é o chão e para cima é negativo.

const W = 90, H = 116, X0 = 45, Y0 = 110;
const K = 0.86; // tamanho final (as medidas das peças são um pouco maiores que os pixels)
const C = {
  linha: "#1b1521", linhaPele: "#7d4640", linhaCab: "#6d6390", linhaCalca: "#0c0b10", linhaLaco: "#7a2a10", linhaSob: "#5b5276",
  pele: "#f7dac6", peleLuz: "#ffefe2", peleS: "#e0b29b", peleS2: "#c08a76",
  cab: "#f7f5fb", cabS: "#d3cbe4", cabS2: "#a79cc4", verm: "#e0383e", amar: "#f7ca38", roxo: "#8a4fd6", preto: "#1b1521",
  olho: "#ffd21c", olhoLuz: "#fff6a8", branco: "#ffffff", cic: "#c9434d", cicS: "#96303c",
  calca: "#2b2932", calcaLuz: "#45424f", calcaS: "#1a181f", laco: "#f26a2c", lacoLuz: "#ff9a55", lacoS: "#b8471e",
  palha: "#dcbc7c", palhaS: "#a98648", tira: "#9a2b2b", sob: "#f0eef6", sobS: "#cbc5da", sobS2: "#a39bbb", faixa: "#7b48c4", faixaS: "#5a3096",
  capa: "#7a3b2e", capaS: "#54241b", folha: "#f7ecd0", folhaS: "#d6c49a", tinta: "#8a7458",
};
const num = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, 0xff000000 + parseInt(v.slice(1), 16)]));

// ---------- pintor: formas sem borda borrada, contorno por camada ----------
class Camada {
  constructor() { this.d = new Uint32Array(W * H); this.y0 = H; this.y1 = -1; } // y0..y1: linhas usadas
  // preenche um polígono; so: só pinta onde já tem desenho (sombra e luz não vazam)
  poli(cor, pts, so = false) {
    const v = num[cor], n = pts.length;
    pts = pts.map(([x, y]) => [x * K, y * K]);
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    this.y0 = Math.max(0, Math.min(this.y0, Math.floor(y0 + Y0))); this.y1 = Math.min(H - 1, Math.max(this.y1, Math.ceil(y1 + Y0)));
    for (let y = Math.max(0, Math.floor(y0 + Y0)); y <= Math.min(H - 1, Math.ceil(y1 + Y0)); y++) {
      const yc = y + 0.5 - Y0, xs = [];
      for (let i = 0; i < n; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
        if ((ay <= yc) !== (by <= yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.max(0, Math.ceil(xs[i] + X0 - 0.5)); x <= Math.min(W - 1, Math.ceil(xs[i + 1] + X0 - 0.5) - 1); x++) { const k = y * W + x; if (!so || this.d[k]) this.d[k] = v; }
    }
  }
  forma(cor, pts, so) { this.poli(cor, curva(pts), so); } // contorno arredondado
  som(cor, pts) { this.poli(cor, curva(pts), true); }      // sombra ou luz, só por dentro
  el(cor, x, y, rx, ry, so) { const p = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832; p.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]); } this.poli(cor, p, so); }
  ponto(cor, x, y, w = 1, h = 1, so = false) {
    x *= K; y *= K; this.y0 = Math.max(0, Math.min(this.y0, Math.round(y + Y0))); this.y1 = Math.min(H - 1, Math.max(this.y1, Math.round(y + Y0) + h));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = Math.round(x + X0) + i, Y = Math.round(y + Y0) + j, k = Y * W + X; if (X >= 0 && X < W && Y >= 0 && Y < H && (!so || this.d[k])) this.d[k] = num[cor]; } }
  traco(cor, pts, so = true) { // linha fina
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let k = 0; k <= n; k++) this.ponto(cor, ax + ((bx - ax) * k) / n - 0.5, ay + ((by - ay) * k) / n - 0.5, 1, 1, so);
    }
  }
  contorno(cor) {
    const o = this.d.slice(), v = num[cor];
    this.y0 = Math.max(0, this.y0 - 1); this.y1 = Math.min(H - 1, this.y1 + 1);
    for (let y = this.y0; y <= this.y1; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!o[k] && ((x && o[k - 1]) || (x < W - 1 && o[k + 1]) || (y && o[k - W]) || (y < H - 1 && o[k + W]))) this.d[k] = v;
    }
  }
  sobre(c) { this.y0 = Math.min(this.y0, c.y0); this.y1 = Math.max(this.y1, c.y1); for (let k = c.y0 * W; k < (c.y1 + 1) * W; k++) if (c.d[k]) this.d[k] = c.d[k]; }
}
function curva(p) { // Catmull-Rom fechada
  const r = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, u = t * t, q = u * t;
      r.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * q)));
    }
  }
  return r;
}
const vira = (s, pts) => pts.map(([x, y]) => [x * s, y]);
// uma camada com contorno próprio, colada no desenho
function parte(base, cor, fn) { const c = new Camada(); fn(c); c.contorno(cor); base.sobre(c); }

// ---------- peças ----------
// Mecha do cabelo: sai branca da raiz e a ponta vai de vermelho a amarelo, roxo e preto
function mecha(c, [x, y], [px, py], larg, curvaX, { cores = true, afia = false } = {}) {
  const dx = px - x, dy = py - y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const em = (t) => { const b = Math.sin(t * Math.PI) * curvaX; return [x + dx * t + nx * b, y + dy * t + ny * b]; };
  const w = (t) => larg * (afia ? (1 - t) ** 1.05 * (1 + 0.5 * t) : (1 - t) ** 0.72);
  const faixa = (cor, a, b, i = -1, j = 1) => {
    const e = [], d = [];
    for (let k = 0; k <= 4; k++) { const t = a + ((b - a) * k) / 4, [mx, my] = em(t); e.push([mx + nx * w(t) * i, my + ny * w(t) * i]); d.push([mx + nx * w(t) * j, my + ny * w(t) * j]); }
    c.poli(cor, [...e, ...d.reverse()]);
  };
  faixa("cab", 0, 1);
  faixa("cabS", 0.05, 0.62, 0.1, 1);
  if (cores) { faixa("verm", 0.48, 1); faixa("amar", 0.6, 1); faixa("roxo", 0.72, 1); faixa("preto", 0.87, 1); }
}

// Braço por juntas: ombro, cotovelo e punho (o antebraço é maior que o bíceps)
function braco(base, [ox, oy], [cx, cy], [px, py], s, { sobretudo, fundo, aberta } = {}) {
  const seg = (ax, ay, bx, by, l) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * s, ny = (dx / L) * s; return l.map(([t, w]) => [ax + dx * t - nx * w, ay + dy * t - ny * w]); };
  // (w positivo = lado de fora do corpo)
  const [mx, my] = [px + (px - cx) * 0.22, py + (py - cy) * 0.22];
  parte(base, "linhaPele", (c) => { // mão
    c.el(fundo ? "peleS" : "pele", mx, my, 4.3, 4.4);
    c.el("peleS", mx - s * 1.6, my + 1.6, 2.6, 2.4, true);
    if (!aberta) for (const k of [-1.6, 0.4, 2.2]) c.ponto("peleS2", mx + k - 0.5, my + 1.6, 1, 2, true);
    c.ponto("peleLuz", mx + s * 1.2 - 0.5, my - 2.6, 2, 1, true);
  });
  const pele = fundo ? "peleS" : "pele";
  parte(base, sobretudo ? "linhaSob" : "linhaPele", (c) => {
    const [b, s1, s2, luz] = sobretudo ? ["sob", "sobS", "sobS2", "branco"] : [pele, "peleS", "peleS2", fundo ? "pele" : "peleLuz"];
    const g = sobretudo ? 1.1 : 0; // folga do pano
    c.forma(b, [...seg(cx, cy, px, py, [[-0.12, 4.6 + g], [0.28, 6.3 + g], [0.68, 5 + g], [1, 3.6 + g * 2]]), ...seg(cx, cy, px, py, [[1, -3.4 - g * 2], [0.62, -4.4 - g], [0.25, -5 - g], [-0.1, -4 - g]])]); // antebraço
    c.forma(b, [...seg(ox, oy, cx, cy, [[-0.42, 2.5], [-0.2, 5.8 + g], [0.2, 6.4 + g], [0.55, 5.2 + g], [1.05, 4.3 + g]]), ...seg(ox, oy, cx, cy, [[1.05, -4 - g], [0.6, -5.2 - g], [0.2, -4.4], [-0.3, -3.5]])]); // deltoide e bíceps
    c.som(s1, [...seg(ox, oy, cx, cy, [[0.2, 0.2], [0.62, -1.4], [1.05, 0.5]]), ...seg(ox, oy, cx, cy, [[1.1, -6], [0.5, -7], [0.1, -6]])]);
    c.som(s1, [...seg(cx, cy, px, py, [[0.05, -0.6], [0.5, -1.2], [1.05, 0.4]]), ...seg(cx, cy, px, py, [[1.05, -7], [0.4, -8], [0, -6]])]);
    c.som(luz, [...seg(ox, oy, cx, cy, [[-0.22, 4], [0.1, 5], [0.32, 4.4]]), ...seg(ox, oy, cx, cy, [[0.24, 2.4], [-0.05, 1.8]])]);
    c.som(luz, [...seg(cx, cy, px, py, [[0.12, 4.6], [0.42, 4.6]]), ...seg(cx, cy, px, py, [[0.4, 2.6], [0.14, 2.8]])]);
    if (!sobretudo) {
      c.traco("peleS2", seg(ox, oy, cx, cy, [[0.5, 5.6], [0.44, 3], [0.36, 0.6]])); // divisa do deltoide
      c.traco("peleS2", seg(cx, cy, px, py, [[-0.02, 3.2], [0.02, 0], [0.06, -2.5]])); // dobra do cotovelo
      if (!fundo) c.traco("peleS", seg(cx, cy, px, py, [[0.3, 1.4], [0.75, 1]]));       // veia do antebraço
    } else {
      c.traco(s2, seg(cx, cy, px, py, [[-0.05, 4], [0.02, 0], [0.12, -4]]));
      const f = (a, z, cor) => c.poli(cor, [...seg(cx, cy, px, py, [[a, 9], [z, 9]]), ...seg(cx, cy, px, py, [[z, -9], [a, -9]])], true);
      f(0.58, 1.3, "faixa"); f(0.58, 0.66, "faixaS"); f(0.94, 1.02, "faixaS");
    }
  });
}

function pe(base, x, y, s, frente = true) {
  parte(base, "linha", (c) => {
    if (frente) {
      c.forma("palhaS", vira(s, [[-4.6, -3], [4.8, -3], [5.6, 0], [0, 1], [-5, 0]]).map(([a, b]) => [a + x, b + y]));
      c.poli("palha", [[x - 4.6, y - 2], [x + 4.8, y - 2], [x + 5, y - 0.6], [x - 5, y - 0.6]], true);
      c.forma("pele", [[x - 3.6, y - 7], [x + 3.6, y - 7], [x + 4.3, y - 3], [x + 3.6, y - 1.4], [x - 3.6, y - 1.4], [x - 4.3, y - 3]]);
      for (const k of [-2.4, -0.6, 1.2, 2.8]) c.ponto("peleS2", x + k, y - 3.4, 1, 2, true);
      c.traco("tira", [[x - 4, y - 5], [x - s * 0.8, y - 3.4], [x + 4, y - 5]]); c.traco("tira", [[x - 4, y - 6], [x - s * 0.8, y - 4.4], [x + 4, y - 6]]);
    }
  });
}

// ---------- cabeça ----------
function rostoFrente(base, y, o) {
  const olhar = o.lendo ? 1 : 0;
  parte(base, "linhaPele", (c) => { for (const s of [-1, 1]) { c.el("pele", s * 10, y - 8.4, 2.2, 3.4); c.ponto("peleS2", s * 10 - 0.5, y - 9.4, 1, 3, true); } });
  parte(base, "linhaPele", (c) => {
    c.forma("pele", [[-9.4, y - 17], [0, y - 19], [9.4, y - 17], [9.6, y - 9], [8, y - 3.8], [3.6, y + 0.2], [0, y + 0.8], [-3.6, y + 0.2], [-8, y - 3.8], [-9.6, y - 9]]);
    c.som("peleS", [[9.9, y - 15], [7.6, y - 9], [7, y - 4.4], [3, y - 0.8], [0, y - 0.2], [0, y + 2], [6, y + 2], [11, y - 5]]); // lado na sombra e queixo quadrado
    c.som("peleS", [[-10, y - 18], [10, y - 18], [10, y - 12.6], [5, y - 13], [0, y - 11.8], [-5, y - 13], [-10, y - 12.6]]); // sombra da franja
    c.som("peleS", [[-9.8, y - 7], [-7.8, y - 5.6], [-6, y - 2], [-9, y - 1]]);
    for (const s of [-1, 1]) {
      const e = (l) => vira(s, l).map(([a, b]) => [a, b + y]);
      if (o.piscando) { c.traco("linha", e([[2, -7.6], [4.4, -7], [7, -7.8]])); c.traco("peleS2", e([[2.6, -9.4], [6.6, -9.8]])); }
      else {
        c.poli("branco", e([[1.6, -8.2], [2.8, -9.8], [6.4, -10.2], [7.8, -8.6], [6.6, -6.2], [2.8, -6]]));
        c.poli("olho", e([[3, -10 + olhar], [6.4, -10 + olhar], [6.4, -6], [3, -6]])); // íris amarela brilhante
        c.ponto("linha", s * 4.7 - 0.5 - (s < 0 ? 0 : 0.01), y - 8.6 + olhar, 1, 3);
        c.ponto("olhoLuz", s * 4.7 - 1.5, y - 9.6 + olhar, 1, 1);
        c.traco("linha", e([[1.4, -8.6], [2.6, -10.2], [6.4, -10.8], [8.4, -9.4]])); // cílios
        c.traco("peleS2", e([[2.8, -5.6], [6.2, -5.8]]));
      }
      c.poli("linhaCab", e([[1.4, -11.2], [3, -12.2], [8.2, -14.2], [8.8, -12.8], [3, -10.8]])); // sobrancelha firme
      c.poli("cabS2", e([[2.2, -11.6], [8, -13.6], [8.2, -13], [3, -11.2]]));
    }
    c.traco("peleS2", [[1, y - 8], [1.2, y - 5.4], [0, y - 4.6]]); c.ponto("peleLuz", -0.6, y - 7, 1, 2);
    c.traco("linhaPele", [[-2.8, y - 2.4], [0, y - 2.2], [3.4, y - 3]]); c.ponto("peleS2", -1, y - 1, 3, 1);
  });
  // brincos na orelha direita dele
  parte(base, "linha", (c) => { c.ponto("amar", -11.4, y - 5, 2, 2); c.ponto("roxo", -11.4, y - 2, 2, 3); });
}

const VENTO = (o, k, f = 1) => Math.sin(o.fase * 6.2832 + k * 1.1) * o.vento * f + (o.vento > 1.6 ? (o.vento - 1.6) * 1.6 * f : 0);
// Cabelo em chama: cada mecha sobe da raiz até a ponta e tem uma segunda ponta do lado (pontas duplas).
// [raiz x, y, ponta x, y, largura, curva, 2ª ponta x, y] a partir do meio da cabeça
const COROA = [
  [-7, 6, -17, 10, 3.6, -2, -15, 14], [-8, 2, -21, 1, 4, -4, -18, 6], [-8, -2, -20, -11, 4.4, -4, -22, -5], [-6, -6, -13, -21, 4.6, -3.4, -17, -16],
  [7, 6, 17, 9, 3.6, 2, 15, 13], [8, 2, 22, 0, 4, 4, 19, 5], [8, -2, 18, -13, 4.4, 4, 21, -8], [6, -6, 11.6, -20, 4.6, 3.4, 16, -17],
  [-2.4, -7, -5, -27, 4.8, -3, -9, -22], [2.6, -7, 3.6, -30, 5, 2.6, -0.6, -23],
];
const COROA_LADO = [ // de perfil a chama vai para trás e para cima
  [-7, 8, -16, 17, 3.8, 2, -11, 19], [-8, 3, -26, 6, 4.4, 5, -21, 10], [-8, -2, -27, -9, 4.8, 5, -25, -3],
  [-6, -5, -20, -23, 5, 5, -22, -16], [-1, -7, -8, -31, 5.2, 4.4, -13, -26], [4, -7, 4, -26, 4.6, 2.4, 0, -25], [8, -4, 13, -17, 3.8, 1.4, 9, -19],
];
function coroa(base, x, y, o, lista = COROA) {
  lista.forEach(([rx, ry, px, py, w, k, qx, qy], i) => parte(base, "linhaCab", (c) => { // cada mecha com o próprio contorno
    const alt = 0.35 + Math.max(0, -py) / 26, v = VENTO(o, i, alt * 1.2), u = VENTO(o, i + 2, 0.4);
    const meio = [x + rx + (px - rx) * 0.3, y + ry + (py - ry) * 0.3];
    mecha(c, meio, [x + qx + v * 0.8, y + qy + u], w * 0.72, k * 0.4, { afia: true });
    mecha(c, [x + rx, y + ry], [x + px + v, y + py + u], w, k, { afia: true });
  }));
  base.el("cab", x, y - 1.5, 10.6, 12);
}
function franja(base, y, o) {
  base.forma("cab", [[-11.4, y - 12], [-10.6, y - 20], [0, y - 25.6], [10.6, y - 20], [11.4, y - 12], [6, y - 15.4], [0, y - 15], [-6, y - 15.4]]);
  parte(base, "linhaCab", (c) => {
    const m = [[-9.4, -17, -11.4, -5, 2.6], [-6.4, -18, -7.6, -10.4, 2.8], [-3, -18.4, -2.2, -9.4, 2.9], [1.4, -18.4, 2.6, -11, 2.8], [5.4, -18, 6.4, -10.6, 2.7], [9.4, -17, 11.4, -4.6, 2.6]];
    m.forEach(([x, b, px, py, w], i) => mecha(c, [x, y + b], [px + VENTO(o, i + 5, 0.5), y + py], w, i < 3 ? 0.8 : -0.8, { cores: i === 0 || i === 5 }));
  });
  base.forma("cab", [[-9.6, y - 16.4], [-8, y - 22], [0, y - 25], [8, y - 22], [9.6, y - 16.4], [4, y - 16.6], [-4, y - 16.6]]); // junta as mechas na raiz
  base.som("cabS", [[-8, y - 20], [-4.4, y - 21], [-5, y - 16], [-8, y - 14]]); base.som("cabS", [[3, y - 21], [8, y - 20], [8, y - 15], [4, y - 16]]);
  for (const [a, e] of [[-5.4, -6.4], [-1.4, -2.4], [3, 3.6], [6.6, 7.6]]) base.traco("cabS2", [[a, y - 22], [e, y - 15]]);
}

// ---------- de frente ----------
function frente(o) {
  const b = new Camada(), r = o.resp, p = o.passo, alto = p ? Math.abs(Math.cos(p * 6.2832)) * -1.2 : 0; // o corpo sobe e desce andando
  const L = p === null ? 0 : Math.sin(p * 6.2832), y = alto - r * 0.4, yo = y - r * 1.5, yc = y - r * 1.3;
  coroa(b, 0, -88 + yc, o);
  for (const s of [-1, 1]) { // pernas: a que avança sobe o pé
    const ergue = Math.max(0, L * s) * 5, abre = 7.4;
    pe(b, s * abre, -ergue, s);
    parte(b, "linhaCalca", (c) => {
      const e = (l) => vira(s, l).map(([a, k]) => [a, k > -14 ? k - ergue : k > -30 ? k - ergue * 0.5 : k + y]);
      c.forma("calca", e([[-0.6, -42], [11, -42], [13.6, -33], [14.4, -22], [13.6, -11], [12.2, -6.4], [3, -6.4], [2, -12], [1.6, -22], [0.2, -31]]));
      c.som("calcaS", e(s > 0 ? [[15, -40], [10.4, -30], [11, -18], [9.6, -5], [16, -5]] : [[3, -34], [5, -22], [5.4, -12], [6.4, -5], [0, -5], [0, -34]]));
      c.som("calcaLuz", e(s > 0 ? [[3.6, -34], [6, -36], [6, -24], [4, -20]] : [[10.6, -36], [12.4, -30], [12.2, -20], [10, -26]]));
      for (const l of [[[3, -13], [7, -11.4], [12.6, -13.6]], [[2.4, -20], [6, -18.4]], [[13.6, -25], [9.6, -22.6]], [[2, -36], [6, -33], [10, -34]]]) c.traco("calcaS", e(l));
      c.traco("calcaLuz", e([[3.4, -8], [12, -8]])); // barra dobrada
    });
  }
  parte(b, "linhaPele", (c) => torso(c, y, yo, r));
  // laço de capitão
  parte(b, "linhaLaco", (c) => {
    c.forma("laco", [[-11.8, -46 + y], [0, -45 + y], [11.8, -46 + y], [12.2, -40 + y], [0, -39 + y], [-12.2, -40 + y]]);
    c.som("lacoS", [[-13, -41.6 + y], [0, -40.6 + y], [13, -41.6 + y], [13, -38 + y], [-13, -38 + y]]);
    c.traco("lacoLuz", [[-10.6, -44.6 + y], [0, -43.6 + y], [10.6, -44.6 + y]]); c.traco("lacoS", [[-11, -43 + y], [-4, -42.4 + y]]);
  });
  parte(b, "linhaLaco", (c) => { // nó e as duas pontas, que balançam
    const v = VENTO(o, 1, 0.9) + L * 1.4;
    c.poli("laco", [[-1, -41 + y], [2.6, -41 + y], [6 + v, -25 + y], [3 + v, -26.6 + y], [1 + v, -24.6 + y]]);
    c.poli("lacoS", [[-2.6, -41 + y], [0.8, -41 + y], [-1 + v * 0.7, -28 + y], [-3 + v * 0.7, -30 + y], [-5 + v * 0.7, -28.6 + y]]);
    c.traco("lacoLuz", [[1.6, -39 + y], [3.8 + v, -27 + y]]);
    c.forma("laco", [[-3.4, -44.6 + y], [2.8, -45 + y], [3.4, -40 + y], [-3, -39.6 + y]]); c.traco("lacoLuz", [[-2, -43.4 + y], [1.4, -43.8 + y]]); c.traco("lacoS", [[-2, -41 + y], [2, -41.2 + y]]);
  });
  const sob = o.sobretudo;
  if (sob) casacoFrente(b, y, yo, o, L);
  // braços
  const balanco = [L * 3.2, -L * 3.2];
  [-1, 1].forEach((s, i) => {
    const ombro = [s * (18.6 + r * 1.1), -65.5 + yo], k = o.bracos?.[i];
    if (k?.atras) return;
    const cot = k ? [k.c[0], k.c[1] + yo] : [s * (24 + r * 0.9), -53.5 + yo * 0.8 - Math.max(0, balanco[i]) * 0.4], pul = k ? [k.p[0], k.p[1] + yo] : [s * (23.4 + r * 0.6 - Math.abs(balanco[i]) * 0.5), -42 + yo * 0.6 - balanco[i]];
    if (!k) braco(b, ombro, cot, pul, s, { sobretudo: sob });
  });
  // pescoço já está no torso; cabeça
  const yh = -71.5 + yc + (o.lendo ? 1.2 : 0);
  rostoFrente(b, yh, o);
  franja(b, yh, o);
  if (o.bracos) { // braços na frente do corpo (lendo o diário)
    [-1, 1].forEach((s, i) => { const k = o.bracos[i]; if (k && !k.naFrente) braco(b, [s * 18.6, -65.5 + yo], [k.c[0], k.c[1] + yo], [k.p[0], k.p[1] + yo], s, { sobretudo: sob }); });
    if (o.livro) livro(b, o.livro, yo);
    [-1, 1].forEach((s, i) => { const k = o.bracos[i]; if (k?.naFrente) braco(b, [s * 18.6, -65.5 + yo], [k.c[0], k.c[1] + yo], [k.p[0], k.p[1] + yo], s, { sobretudo: sob }); });
  }
  return b;
}

function torso(c, y, yo, r) {
  const g = r * 1.2; // o peito enche de ar
  c.forma("pele", [[-4.6, -76 + yo], [4.6, -76 + yo], [6, -72 + yo], [13, -70 + yo], [19 + g, -66 + yo], [18 + g, -58 + yo], [15.6 + g * 0.8, -52 + y], [11.8, -45 + y], [11.4, -40 + y], [-11.4, -40 + y], [-11.8, -45 + y], [-15.6 - g * 0.8, -52 + y], [-18 - g, -58 + yo], [-19 - g, -66 + yo], [-13, -70 + yo], [-6, -72 + yo]]);
  c.som("peleS", [[-5, -74 + yo], [5, -74 + yo], [5.6, -71 + yo], [2, -68.6 + yo], [-2, -68.6 + yo], [-5.6, -71 + yo]]); // sombra do queixo
  for (const s of [-1, 1]) {
    const e = (l) => vira(s, l);
    c.som("peleS", e([[16.6 + g, -60 + yo], [13.6 + g, -54 + y], [9.6, -45 + y], [9.6, -39 + y], [20, -39 + y], [21, -60 + yo]])); // lateral (dorsal)
    c.som("peleS", e([[0.3, -57.4 + yo], [6, -55.2 + yo], [13 + g, -57 + yo], [16 + g, -61 + yo], [16 + g, -57 + yo], [11, -52.6 + yo], [5, -52.2 + yo], [0.3, -54.6 + yo]])); // embaixo do peitoral
    c.traco("peleS2", e([[1, -56.6 + yo], [6.4, -54.8 + yo], [12.6 + g, -56.6 + yo], [15.6 + g, -61 + yo]]));
    c.som("peleLuz", e([[3, -66 + yo], [9, -67 + yo], [12 + g, -64 + yo], [9, -61 + yo], [4, -61.6 + yo]]));
    c.ponto("peleS2", s * (9.4 + g * 0.6) - 0.5, -58.4 + yo, 2, 1);
    c.traco("peleS2", e([[2.4, -69.4 + yo], [7, -68.8 + yo], [13, -67.6 + yo]])); // clavícula
    c.traco("peleS", e([[2.6, -74 + yo], [1.4, -70 + yo]]));
    c.traco("peleS2", e([[5, -40.6 + y], [9.4, -45.6 + y], [10.2, -49 + y]])); // V da cintura
    for (const l of [-52, -48.6, -45.2]) { c.ponto("peleLuz", s > 0 ? 1.4 : -4, l + y * 0.8 - 0.6, 3, 1); c.traco("peleS2", e([[1, l + 2 + y * 0.8], [4.6, l + 1.7 + y * 0.8]])); } // abdômen
    c.traco("peleS", e([[5.6, -52 + y], [6, -47 + y], [5, -42 + y]]));
    for (const l of [-53, -50.4]) c.traco("peleS2", e([[9, l + y], [12, l - 1.6 + y]])); // serrátil
  }
  c.traco("peleS2", [[0, -67 + yo], [0, -56 + yo]]); c.traco("peleS2", [[0, -54 + y], [0, -41.4 + y]]);
  // cicatriz: do abdômen ao lado esquerdo do pescoço
  const cic = [[7.4, -43.4 + y], [4.4, -48 + y], [6.8, -53 + y], [5, -58.6 + yo], [7.6, -64 + yo], [5.6, -69 + yo], [4.6, -74.4 + yo]];
  c.traco("cicS", cic.map(([a, k]) => [a + 1, k])); c.traco("cic", cic); c.traco("cic", cic.map(([a, k]) => [a, k + 1]));
  for (const [a, k] of [[5.4, -46 + y], [5.4, -51 + y], [6, -61 + yo], [6.6, -66.6 + yo]]) c.traco("cicS", [[a - 1.6, k - 0.6], [a + 2.2, k + 0.6]]); // pontos
}

function casacoFrente(b, y, yo, o, L) {
  for (const s of [-1, 1]) parte(b, "linhaSob", (c) => {
    const v = VENTO(o, s, 1.2) + L * 1.2, e = (l) => vira(s, l);
    const ab = [[4.6, -74 + yo], [9.4, -66 + yo], [9.6, -52 + y], [10, -40 + y], [9.6 + s * v * 0.6, -24], [8.6 + s * v, -9]];
    c.poli("sob", e([...ab, [18.4 + s * v, -8], [18.2 + s * v * 0.6, -24], [15.4, -42 + y], [17, -54 + y], [20.6, -66 + yo], [13, -71.6 + yo], [7, -76 + yo]]));
    c.som("sobS", e([[16, -58 + y], [13.4, -44 + y], [15 + s * v, -9], [21 + s * v, -9], [21, -58 + y]]));
    c.traco("sobS2", e([[13.6, -40 + y], [13.4 + s * v * 0.5, -26], [13.8 + s * v, -11]]));
    c.traco("sobS2", e([[14.6, -50 + y], [11.6, -45 + y]]));
    c.poli("faixa", e([...ab, [11.6 + s * v, -9], [12.4 + s * v * 0.6, -24], [12.8, -40 + y], [12.4, -52 + y], [12.4, -66 + yo], [7, -75.6 + yo]]), true); // faixa roxa da abertura
    c.traco("faixaS", e([[12.4, -66 + yo], [12.4, -52 + y], [12.8, -40 + y], [12.4 + s * v * 0.6, -24], [11.6 + s * v, -9]]));
    c.forma("branco", e([[5, -76.4 + yo], [9, -75 + yo], [13.6, -69 + yo], [10, -66.6 + yo], [7.6, -70 + yo]])); // gola
  });
}

// O diário (o mesmo de couro do menu). q: 0 fechado … 1 aberto; vira: folha passando (0..1)
function livro(b, { x, y, q, vira: f = 0 }, yo) {
  const l = 3 + 8 * q, t = y + yo;
  parte(b, "linha", (c) => {
    if (q < 0.15) { c.poli("capa", [[x - 5, t - 7], [x + 5, t - 7], [x + 5, t + 6], [x - 5, t + 6]]); c.poli("capaS", [[x - 5, t - 7], [x - 3, t - 7], [x - 3, t + 6], [x - 5, t + 6]]); c.poli("folhaS", [[x + 4, t - 6], [x + 5, t - 6], [x + 5, t + 5], [x + 4, t + 5]]); c.ponto("amar", x, t - 2, 2, 2); return; }
    c.poli("capa", [[x - l - 1, t - 8], [x, t - 6], [x + l + 1, t - 8], [x + l + 1, t + 5], [x, t + 7.4], [x - l - 1, t + 5]]);
    // vemos o lado de fora da capa; as folhas aparecem por cima
    c.poli("folha", [[x - l, t - 9.4], [x, t - 7.4], [x + l, t - 9.4], [x + l, t - 7], [x, t - 5], [x - l, t - 7]]);
    c.traco("folhaS", [[x - l, t - 8], [x, t - 6], [x + l, t - 8]]);
    c.poli("capaS", [[x - 1.4, t - 5], [x + 1.4, t - 5], [x + 1.4, t + 7.4], [x - 1.4, t + 7.4]], true);
    c.traco("capaS", [[x - l + 1, t + 3.4], [x - 3, t + 5]]); c.traco("capaS", [[x + 3, t + 5], [x + l - 1, t + 3.4]]);
    c.ponto("amar", x + l * 0.5 - 1, t - 2, 2, 3); c.ponto("amar", x - l * 0.5 - 1, t - 2, 2, 3);
    if (f > 0) { const a = Math.cos(f * Math.PI) * l * 0.9, h = Math.sin(f * Math.PI) * 6; c.poli("folha", [[x - 0.6, t - 6], [x + a, t - 9 - h], [x + a * 0.96, t - 6 - h * 0.6], [x + 0.6, t - 4.6]]); c.traco("tinta", [[x + a * 0.3, t - 7 - h * 0.35], [x + a * 0.8, t - 8 - h * 0.8]]); }
  });
}

// ---------- de costas ----------
function costas(o) {
  const b = new Camada(), r = o.resp, p = o.passo, L = p === null ? 0 : Math.sin(p * 6.2832), y = (p ? Math.abs(Math.cos(p * 6.2832)) * -1.2 : 0) - r * 0.4, yo = y - r * 1.5, sob = o.sobretudo;
  for (const s of [-1, 1]) {
    const ergue = Math.max(0, L * s) * 5, x = s * 7.4;
    parte(b, "linha", (c) => { // calcanhar no zori
      c.forma("palhaS", [[x - 4.8, -3 - ergue], [x + 4.8, -3 - ergue], [x + 5, -ergue], [x, 1 - ergue], [x - 5, -ergue]]);
      c.traco("palha", [[x - 4, -1.6 - ergue], [x + 4, -1.6 - ergue]]);
      c.forma("pele", [[x - 3.4, -8 - ergue], [x + 3.4, -8 - ergue], [x + 3.8, -3 - ergue], [x, -1.6 - ergue], [x - 3.8, -3 - ergue]]); c.traco("peleS", [[x - 2, -3 - ergue], [x + 2, -3 - ergue]]);
    });
    parte(b, "linhaCalca", (c) => {
      const e = (l) => vira(s, l).map(([a, k]) => [a, k > -14 ? k - ergue : k > -30 ? k - ergue * 0.5 : k + y]);
      c.forma("calca", e([[-0.6, -42], [11, -42], [13.6, -33], [14.4, -22], [13.6, -11], [12.2, -6.4], [3, -6.4], [2, -12], [1.6, -22], [0.2, -31]]));
      c.som("calcaS", e(s > 0 ? [[15, -40], [10.4, -30], [11, -18], [9.6, -5], [16, -5]] : [[3, -34], [5, -22], [5.4, -12], [6.4, -5], [0, -5], [0, -34]]));
      c.traco("calcaS", e([[1, -31], [5, -29.4], [10.6, -32]])); c.som("calcaLuz", e([[4, -38], [9, -38], [8, -34], [4.4, -34]]));
      c.traco("calcaS", e([[3, -13], [7, -11.4], [12.6, -13.6]])); c.traco("calcaS", e([[4, -19], [8, -20.6]])); c.traco("calcaLuz", e([[3.4, -8], [12, -8]]));
    });
  }
  parte(b, "linhaPele", (c) => {
    const g = r * 1.1;
    c.forma("pele", [[-4.6, -76 + yo], [4.6, -76 + yo], [6, -72 + yo], [13, -70 + yo], [19 + g, -66 + yo], [18.4 + g, -57 + yo], [15.6 + g, -51 + y], [11.8, -45 + y], [11.4, -40 + y], [-11.4, -40 + y], [-11.8, -45 + y], [-15.6 - g, -51 + y], [-18.4 - g, -57 + yo], [-19 - g, -66 + yo], [-13, -70 + yo], [-6, -72 + yo]]);
    for (const s of [-1, 1]) {
      const e = (l) => vira(s, l);
      c.som("peleS", e([[1, -61 + yo], [8, -58 + yo], [13, -61 + yo], [9, -53 + y], [2.4, -45 + y], [1, -52 + y]])); // escápula para dentro
      c.som("peleS", e([[17 + g, -58 + yo], [12.4, -49 + y], [9.8, -40 + y], [20, -40 + y], [22, -58 + yo]]));
      c.traco("peleS2", e([[3, -68 + yo], [7, -64 + yo], [8, -59.6 + yo], [13.6, -61.6 + yo], [16, -65 + yo]])); // trapézio e escápula
      c.traco("peleS2", e([[15.6 + g, -56 + yo], [10.6, -50 + y], [4.6, -44 + y]])); // dorsal em V
      c.som("peleLuz", e([[9, -67 + yo], [14, -66 + yo], [12, -63 + yo], [9, -63.4 + yo]])); c.som("peleLuz", e([[11, -57 + yo], [14, -58 + yo], [12.6, -53.6 + y], [10.6, -53.6 + y]]));
      c.ponto("peleS2", s * 3.4 - 0.5, -43 + y, 2, 1);
    }
    c.traco("peleS2", [[0, -70 + yo], [0, -42 + y]]); c.traco("peleS", [[1, -66 + yo], [1, -44 + y]]);
  });
  parte(b, "linhaLaco", (c) => {
    c.forma("laco", [[-11.8, -46 + y], [0, -45 + y], [11.8, -46 + y], [12.2, -40 + y], [0, -39 + y], [-12.2, -40 + y]]);
    c.som("lacoS", [[-13, -41.6 + y], [0, -40.6 + y], [13, -41.6 + y], [13, -38 + y], [-13, -38 + y]]); c.traco("lacoLuz", [[-10.6, -44.6 + y], [0, -43.6 + y], [10.6, -44.6 + y]]);
  });
  if (sob) parte(b, "linhaSob", (c) => {
    const v = VENTO(o, 1, 1.3) + L * 1.2;
    c.poli("sob", [[-7, -76 + yo], [7, -76 + yo], [13, -71.6 + yo], [20.6, -66 + yo], [17.4, -54 + y], [15.4, -42 + y], [18 + v, -24], [18.6 + v * 1.4, -8], [0.8 + v, -7], [0, -26], [-0.8 + v, -7], [-18.6 + v * 1.4, -8], [-18 + v, -24], [-15.4, -42 + y], [-17.4, -54 + y], [-20.6, -66 + yo], [-13, -71.6 + yo]]);
    c.som("sobS", [[17, -60 + y], [11, -46 + y], [13 + v, -9], [22 + v, -9], [22, -60 + y]]); c.som("sobS", [[-3, -58 + y], [3, -58 + y], [2, -40 + y], [4 + v, -9], [-3 + v, -9], [-2, -40 + y]]);
    for (const s of [-1, 1]) { c.traco("sobS2", [[s * 9, -64 + y], [s * 7, -50 + y]]); c.traco("sobS2", [[s * 9, -40 + y], [s * 10 + v, -10]]); c.traco("sobS2", [[s * 14.6, -45 + y], [s * 8, -42 + y]]); }
    c.poli("faixa", [[-22 + v, -11.6], [22 + v, -11.6], [22 + v, -9.6], [-22 + v, -9.6]], true); // barra roxa
    c.traco("sobS2", [[0, -40 + y], [0, -26], [v, -8]]);
  });
  [-1, 1].forEach((s) => { const k = -L * s * 3.2; braco(b, [s * (18.6 + r), -65.5 + yo], [s * (24 + r * 0.9), -53.5 + yo * 0.8], [s * (23.4 - Math.abs(k) * 0.5), -42 + yo * 0.6 - k], s, { sobretudo: sob }); });
  // cabelo: mais liso atrás, cai até o começo das costas
  const yh = -71.5 + y - r * 1.3;
  parte(b, "linhaPele", (c) => { for (const s of [-1, 1]) c.el("pele", s * 10, yh - 8.4, 2.2, 3.4); });
  parte(b, "linha", (c) => { c.ponto("amar", 9.6, yh - 5, 2, 2); c.ponto("roxo", 9.6, yh - 2, 2, 3); });
  coroa(b, 0, -88 + y - r * 1.3, o, COROA);
  parte(b, "linhaCab", (c) => {
    c.forma("cab", [[-10.8, yh - 12], [0, yh - 14], [10.8, yh - 12], [10, yh - 4], [6, yh + 1], [0, yh + 2], [-6, yh + 1], [-10, yh - 4]]);
    [[-8, -9.4, 5], [-4.4, -5, 8], [-0.6, 0.4, 9.6], [3.6, 5, 7.6], [7.6, 9.6, 4.6]].forEach(([x, px, py], i) => mecha(c, [x, yh - 6], [px + VENTO(o, i, 0.7), yh + py], 3.6, i < 2 ? 0.8 : -0.8));
  });
  b.forma("cab", [[-10.6, yh - 10], [-10, yh - 20], [0, yh - 25.6], [10, yh - 20], [10.6, yh - 10], [0, yh - 6]]);
  {
    const c = b;
    c.som("cabS", [[4, yh - 22], [10, yh - 14], [9, yh - 5], [6, yh - 6], [6, yh - 14]]); c.som("cabS", [[-7, yh - 13], [-4, yh - 12], [-4, yh - 4], [-7, yh - 5]]);
    for (const [a, e] of [[-6, -7], [-2, -2.6], [2.4, 2.8], [6.4, 7]]) c.traco("cabS2", [[a * 0.6, yh - 24], [a, yh - 13], [e, yh - 3]]);
  }
  return b;
}

// ---------- de lado (olhando para a direita; para a esquerda é espelhado, com a cicatriz e sem os brincos) ----------
function perfil(o) {
  const b = new Camada(), r = o.resp, p = o.passo, esq = o.dir === "esquerda", anda = p !== null, sob = o.sobretudo;
  const y = (anda ? Math.abs(Math.sin(p * 6.2832)) * 1.4 - 1.2 : 0) - r * 0.4, yo = y - r * 1.5, g = r * 1.4;
  // perna: ângulo da coxa conforme o passo; o joelho dobra quando ela volta para a frente
  const perna = (f, fundo) => {
    const a = anda ? Math.sin(f * 6.2832) * 0.5 : fundo ? 0.13 : -0.05, dobra = anda ? Math.max(0, Math.cos(f * 6.2832)) * 0.75 + 0.08 : 0.04;
    const q = [0, -40 + y], j = [q[0] + Math.sin(a) * 18, q[1] + Math.cos(a) * 18], t = [j[0] + Math.sin(a - dobra) * 17, j[1] + Math.cos(a - dobra) * 17];
    const chao = Math.min(0, t[1] + 5.4), ti = Math.max(-0.55, Math.min(0.5, anda ? -(a - dobra * 0.8) * 0.6 : 0));
    parte(b, "linha", (c) => {
      const pt = ([u, v]) => [t[0] + u * Math.cos(ti) + v * Math.sin(ti), chao + v * Math.cos(ti) - u * Math.sin(ti)];
      c.poli("palhaS", [[-5, -2.4], [10, -2.4], [10.6, 0], [-5, 0]].map(pt)); c.poli("palha", [[-5, -2.4], [10, -2.4], [10, -1.2], [-5, -1.2]].map(pt));
      c.forma(fundo ? "peleS" : "pele", [[-3.6, -8], [2.4, -8], [5, -5.4], [9, -4], [9.6, -2.4], [-4.4, -2.4], [-4.4, -4.6]].map(pt));
      c.traco("tira", [[0.4, -3.2], [3.6, -6.2], [6.6, -3.6]].map(pt)); c.ponto("peleS2", ...pt([7.6, -3.4]), 1, 1, true);
    });
    parte(b, "linhaCalca", (c) => {
      const lado = (P, Q, w) => { const dx = Q[0] - P[0], dy = Q[1] - P[1], d = Math.hypot(dx, dy); return [P[0] + (dy / d) * w, P[1] - (dx / d) * w]; };
      c.forma(fundo ? "calcaS" : "calca", [lado(q, j, 9.4), lado(j, t, 8), lado(t, [2 * t[0] - j[0], 2 * t[1] - j[1]], 5.6), lado(t, [2 * t[0] - j[0], 2 * t[1] - j[1]], -6), lado(j, t, -7.4), lado(q, j, -9.2), [q[0] - 7, q[1] - 3], [q[0] + 8, q[1] - 3]]);
      if (fundo) return;
      c.som("calcaS", [lado(q, j, -4), lado(j, t, -2.6), lado(t, [2 * t[0] - j[0], 2 * t[1] - j[1]], -1), lado(t, [2 * t[0] - j[0], 2 * t[1] - j[1]], -8), lado(j, t, -10), lado(q, j, -12)]);
      c.som("calcaLuz", [[q[0] + 3, q[1] + 3], [q[0] + 6.4, q[1] + 4], lado(j, t, 5), lado(j, t, 2.6)]);
      c.traco("calcaS", [lado(j, t, 7), [j[0] + 1, j[1] + 2], lado(j, t, -5)]); c.traco("calcaLuz", [[t[0] - 5, t[1] + 0.6], [t[0] + 5, t[1] + 0.6]]);
    });
  };
  const f1 = anda ? p : 0, bal = anda ? Math.sin(p * 6.2832) : 0;
  const cabX = 3, yh = -71.5 + y - r * 1.3;
  // braço de trás
  braco(b, [2 + g * 0.4, -64.5 + yo], [1 + bal * 7, -53 + yo], [6 + bal * 13, -43.6 + yo - Math.abs(bal) * 3], -1, { sobretudo: sob, fundo: true });
  perna(f1 + 0.5, true);
  if (sob) parte(b, "linhaSob", (c) => { const v = VENTO(o, 1, 1.2) - (anda ? 4 : 0); c.poli("sobS2", [[-8, -50 + y], [8, -50 + y], [9 + v * 0.3, -9], [-13 + v, -9]]); });
  perna(f1, false);
  parte(b, "linhaPele", (c) => {
    c.forma("pele", [[-3.4, -77 + yo], [5.4, -76 + yo], [7, -71 + yo], [11 + g, -66 + yo], [12.6 + g, -60 + yo], [10.6 + g * 0.7, -55 + yo], [9.4, -48 + y], [8.8, -40 + y], [-7.4, -40 + y], [-7.4, -46 + y], [-10, -55 + y], [-10.4, -64 + yo], [-7.6, -70 + yo]]);
    c.som("peleS", [[-12, -66 + yo], [-7, -62 + yo], [-6, -52 + y], [-3.6, -40 + y], [-12, -40 + y]]);
    c.som("peleS", [[2, -56.4 + yo], [8, -55 + yo], [12.6 + g, -58 + yo], [10.6, -52 + yo], [4, -52 + yo]]); c.traco("peleS2", [[3, -56 + yo], [8, -55 + yo], [12 + g, -58.4 + yo]]);
    c.som("peleLuz", [[5, -66 + yo], [9 + g, -65.4 + yo], [10 + g, -61 + yo], [6, -61 + yo]]); c.ponto("peleS2", 10 + g, -59.4 + yo, 1, 1);
    c.som("peleS", [[-2, -75 + yo], [6, -74 + yo], [6, -71 + yo], [0, -71 + yo]]);
    for (const l of [-51, -47.6, -44.4]) c.traco("peleS2", [[6, l + y], [9, l - 0.4 + y]]); c.traco("peleS2", [[5.4, -53 + y], [5.8, -42 + y]]); for (const l of [-53, -50]) c.traco("peleS2", [[0, l + y], [3, l + 1.2 + y]]);
    if (esq) { const k = [[7, -43 + y], [6, -48 + y], [8, -53 + y], [6.6, -59 + yo], [7.6, -65 + yo], [4, -70 + yo], [3.4, -75.4 + yo]]; c.traco("cicS", k.map(([u, w]) => [u - 1, w])); c.traco("cic", k); c.traco("cic", k.map(([u, w]) => [u, w + 1])); }
  });
  parte(b, "linhaLaco", (c) => {
    c.forma("laco", [[-8, -46 + y], [9.6, -46.6 + y], [10, -40.4 + y], [-8, -40 + y]]); c.som("lacoS", [[-9, -41.6 + y], [11, -42 + y], [11, -38 + y], [-9, -38 + y]]); c.traco("lacoLuz", [[-6.6, -44.6 + y], [8.4, -45 + y]]);
    const v = VENTO(o, 1, 0.9) - bal * 1.2 - (anda ? 2 : 0); c.poli("laco", [[6.4, -42 + y], [9.8, -42 + y], [10.6 + v, -28 + y], [8.6 + v, -29.6 + y], [6.6 + v, -28 + y]]); c.traco("lacoLuz", [[8.2, -40 + y], [8.8 + v, -30 + y]]);
    c.forma("laco", [[6.4, -45.4 + y], [10.8, -45.4 + y], [11, -40.6 + y], [6.6, -40.6 + y]]);
  });
  if (sob) parte(b, "linhaSob", (c) => {
    const v = VENTO(o, 1, 1.4) - (anda ? 4.5 : 0);
    c.poli("sob", [[-5, -77 + yo], [3, -75 + yo], [5, -66 + yo], [5, -52 + y], [4.4, -40 + y], [4 + v * 0.5, -24], [3 + v, -8], [-14 + v * 1.5, -8], [-11.6 + v * 0.8, -24], [-9, -42 + y], [-11.6, -55 + y], [-11.8, -66 + yo], [-8.6, -71 + yo]]);
    c.som("sobS", [[-13, -60 + y], [-6, -56 + y], [-5, -40 + y], [-7 + v, -9], [-18 + v * 1.4, -9], [-12, -40 + y]]); c.traco("sobS2", [[-2, -42 + y], [-3 + v, -10]]); c.traco("sobS2", [[-8.4, -46 + y], [-3, -43 + y]]);
    c.poli("faixa", [[1.6, -74.6 + yo], [6, -74.6 + yo], [6, -40 + y], [6 + v, -8], [0.4 + v, -8], [1.4 + v * 0.5, -24], [1.8, -40 + y], [2, -66 + yo]], true); c.traco("faixaS", [[2, -66 + yo], [1.8, -40 + y], [1.4 + v * 0.5, -24], [0.6 + v, -9]]);
    c.forma("branco", [[-6.6, -77.6 + yo], [-1, -76 + yo], [5, -69 + yo], [1, -67 + yo], [-5, -72 + yo]]);
  });
  // cabeça de perfil
  coroa(b, cabX - 1, -88 + y - r * 1.3, o, COROA_LADO);
  parte(b, "linhaPele", (c) => {
    c.forma("pele", [[cabX - 7, yh - 16], [cabX + 6, yh - 18], [cabX + 8.4, yh - 12.6], [cabX + 8.4, yh - 9.6], [cabX + 10, yh - 6.4], [cabX + 8.8, yh - 5], [cabX + 9.4, yh - 3], [cabX + 8.4, yh - 0.4], [cabX + 5.4, yh + 0.8], [cabX - 2, yh - 2.4], [cabX - 6, yh - 6]]);
    c.som("peleS", [[cabX - 7, yh - 8], [cabX - 1, yh - 5], [cabX + 5, yh - 1], [cabX + 5, yh + 2], [cabX - 7, yh]]); c.som("peleS", [[cabX - 6, yh - 18], [cabX + 10, yh - 18], [cabX + 9, yh - 13], [cabX + 2, yh - 13.4], [cabX - 6, yh - 12]]);
    if (o.piscando) c.traco("linha", [[cabX + 4, yh - 7.6], [cabX + 7.6, yh - 7.6]]);
    else { c.poli("branco", [[cabX + 3.4, yh - 9.6], [cabX + 8, yh - 9.8], [cabX + 8, yh - 6.4], [cabX + 4, yh - 6.4]]); c.poli("olho", [[cabX + 5.4, yh - 9.8], [cabX + 8, yh - 9.8], [cabX + 8, yh - 6.2], [cabX + 5.4, yh - 6.2]]); c.ponto("linha", cabX + 6.4, yh - 8.6, 1, 2); c.traco("linha", [[cabX + 3, yh - 9.6], [cabX + 5, yh - 10.6], [cabX + 8.4, yh - 10]]); }
    c.poli("linhaCab", [[cabX + 2.4, yh - 13.6], [cabX + 9, yh - 11.8], [cabX + 8.6, yh - 10.6], [cabX + 2.6, yh - 12]]);
    c.traco("linhaPele", [[cabX + 5.6, yh - 2.8], [cabX + 9, yh - 3]]); c.ponto("peleS2", cabX + 8.6, yh - 5.4, 1, 1);
  });
  parte(b, "linhaPele", (c) => { c.el("pele", cabX - 3.4, yh - 8, 2.3, 3.4); c.traco("peleS2", [[cabX - 3, yh - 9.6], [cabX - 4, yh - 7.6], [cabX - 3, yh - 6.6]]); });
  if (!esq) parte(b, "linha", (c) => { c.ponto("amar", cabX - 4.6, yh - 4.6, 2, 2); c.ponto("roxo", cabX - 4.6, yh - 1.6, 2, 3); });
  parte(b, "linhaCab", (c) => {
    [[5, -18, 9.6, -9.6, 2.7], [1.6, -17.6, 5, -10.6, 2.8], [-2.4, -15.6, -0.6, -5, 2.8], [-7, -14, -8, -1, 3.4], [-9.4, -12, -12, 2.6, 3.4]].forEach(([x, k, px, py, w], i) => mecha(c, [cabX + x, yh + k], [cabX + px + VENTO(o, i + 4, 0.5), yh + py], w, i < 3 ? -0.7 : 0.8, { cores: i > 1 }));
  });
  b.forma("cab", [[cabX - 11, yh - 11], [cabX - 9.6, yh - 20], [cabX - 1, yh - 25.6], [cabX + 6, yh - 21], [cabX + 7.6, yh - 16.4], [cabX + 2, yh - 16], [cabX - 3, yh - 13], [cabX - 7, yh - 9]]);
  b.som("cabS", [[cabX - 9, yh - 18], [cabX - 4, yh - 20], [cabX - 5, yh - 13], [cabX - 9, yh - 10]]);
  for (const [u, w, a, k] of [[1, -24, 3, -17], [-3, -23, -2, -15], [-6, -21, -6.4, -11]]) b.traco("cabS2", [[cabX + u, yh + w], [cabX + a, yh + k]]);
  // braço da frente
  braco(b, [-1 + g * 0.3, -64.5 + yo], [-3 - bal * 8, -52.6 + yo], [1.6 - bal * 13, -41.6 + yo - Math.abs(bal) * 3], -1, { sobretudo: sob });
  return b;
}

// ---------- animações de quando ele está parado ----------
const suave = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const entre = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const DURACAO = { folego: 6.4, cabelo: 6, chamas: 7.5, diario: 10 };

// Braços e livro em cada momento de olhar o diário: mão no bolso, tira, abre, lê virando folhas, fecha e guarda
function poseDiario(t) {
  const D = DURACAO.diario, SOLTO = [[-24, -53.5], [-23.4, -42]], BOLSO = [[-25.6, -53], [-13.6, -38]], LENDO = [[-22.6, -52], [-9.4, -52.6]], SOLTA = [[24, -53.5], [23.4, -42]], APOIA = [[22.6, -52], [9.4, -52.6]];
  const volta = D - t, k = Math.min(t, volta); // guardar é o contrário de tirar
  const mist = (A, B, q) => ({ c: entre(A[0], B[0], q), p: entre(A[1], B[1], q) });
  let dir, esq = mist(SOLTA, APOIA, suave((k - 1.3) / 0.6)), liv = null;
  if (k < 0.7) dir = mist(SOLTO, BOLSO, suave(k / 0.6));
  else {
    const q = suave((k - 0.8) / 0.8);
    dir = mist(BOLSO, LENDO, q);
    const x = dir.p[0] + (0 - LENDO[1][0]) * q, abre = suave((k - 1.9) / 0.5);
    let vira = 0;
    for (const v of [3.6, 5.2, 6.6]) if (t > v && t < v + 0.55) vira = (t - v) / 0.55;
    if (k > 0.8) liv = { x: x - 1 + q, y: dir.p[1] - 1.5 - q * 1.5, q: abre, vira };
  }
  if (liv && liv.vira) esq.p = [9.4 - Math.sin(liv.vira * Math.PI) * 7, -52.6 - Math.sin(liv.vira * Math.PI) * 5]; // a mão vira a folha
  const pronto = (o) => ({ ...o, naFrente: k > 1.6 });
  return { bracos: [pronto(dir), pronto(esq)], livro: liv, lendo: k > 1.7 };
}

/** Monta um quadro. op: dir, sobretudo, piscando, passo (null parado, 0..1 andando), resp 0..1, fase 0..1 e vento do cabelo. */
export function pintar(op) {
  const o = { passo: null, resp: 0, fase: 0, vento: 0.7, ...op };
  const c = o.dir === "cima" ? costas(o) : o.dir === "baixo" ? frente(o) : perfil(o);
  c.contorno("linha"); // contorno de fora, escuro
  if (o.dir === "esquerda") for (let y = 0; y < H; y++) c.d.subarray(y * W, y * W + W).reverse();
  return { w: W, h: H, d: c.d };
}

// ---------- quadros prontos (guardados para não redesenhar) ----------
const cache = new Map();
function quadro(op, chave) {
  let c = cache.get(chave);
  if (c) { cache.delete(chave); cache.set(chave, c); return c; } // o mais usado fica no fim
  const { w, h, d } = pintar(op);
  c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"), im = g.createImageData(w, h), v = new Uint8ClampedArray(im.data.buffer);
  for (let i = 0; i < d.length; i++) if (d[i]) { v[i * 4] = (d[i] >> 16) & 255; v[i * 4 + 1] = (d[i] >> 8) & 255; v[i * 4 + 2] = d[i] & 255; v[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  cache.set(chave, c);
  if (cache.size > 260) cache.delete(cache.keys().next().value);
  return c;
}

// Quando nada acontece ele só respira de leve. A cada 1 a 2 minutos, parado, faz uma animação sorteada
// (sem repetir até passar por todas). Andar, abrir menu ou batalhar interrompe.
export class Ocioso {
  constructor(sorte = Math.random) { this.sorte = sorte; this.saco = []; this.nome = null; this.parado = 0; this.marcar(); }
  marcar() { this.falta = 60 + this.sorte() * 60; }
  comecar(nome) { this.nome = nome; this.t = 0; }
  parar() { if (this.nome) { this.nome = null; this.marcar(); } }
  passar(dt, livre) {
    this.parado = livre ? this.parado + dt : 0;
    if (!livre) this.parar();
    if (this.nome) { this.t += dt; if (this.t >= DURACAO[this.nome]) this.parar(); return; }
    this.falta -= dt;
    if (this.falta <= 0 && this.parado > 2.5) {
      if (!this.saco.length) this.saco = Object.keys(DURACAO).filter((n) => n !== this.ultima);
      this.ultima = this.saco.splice(Math.floor(this.sorte() * this.saco.length), 1)[0];
      this.comecar(this.ultima);
    }
  }
  forca(sobe = 0.8) { return this.nome ? suave(this.t / sobe) * suave((DURACAO[this.nome] - this.t) / sobe) : 0; }
}

// Chamas saindo do corpo, nas cores das pontas do cabelo. atras: a metade que fica por trás dele
const CORES_FOGO = [["#8a4fd6", "#e0383e", "#f7ca38"], ["#e0383e", "#ff8a2c", "#fff0a0"], ["#5a3096", "#8a4fd6", "#ff6a4a"]];
function chamas(ctx, cx, base, t, f, atras) {
  const n = atras ? 46 : 9;
  for (let i = 0; i < n; i++) {
    const a = Math.sin(i * 12.9898 + (atras ? 0 : 5)) * 43758.5453, r = a - Math.floor(a), b = Math.sin(i * 78.233) * 12543.123, q = b - Math.floor(b);
    const vida = (t * (0.6 + r * 0.5) + q) % 1, u0 = ((i + 0.5) / n) * 2 - 1, lado = u0 * (atras ? 31 : 19); // nascem em volta do corpo todo
    const y0 = atras ? base - 2 - r * 62 * (1 - Math.abs(u0) * 0.35) : base - 1 - r * 8;
    const cresce = Math.sin(Math.min(1, vida * 1.15 + 0.08) * Math.PI), s = cresce * (atras ? 15 : 6) * (0.65 + r * 0.55) * f;
    if (s < 1.5) continue;
    const x = cx + lado * (1 + vida * 0.15) + Math.sin(t * 5 + i * 1.7) * 2.5 * vida, y = y0 - vida * (atras ? 34 : 14);
    CORES_FOGO[i % 3].forEach((cor, k) => { // três camadas; cada tira é uma linha de pixels da labareda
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

/**
 * Desenha o personagem com os pés na base do tile cujo canto superior esquerdo é (px, py), em pixels da tela.
 * op: dir, passo (0..1 do ciclo, ou null parado), t (segundos), piscando, sobretudo, ocioso (Ocioso)
 */
export function desenharPersonagem(ctx, px, py, { dir, passo = null, t, piscando = false, sobretudo = false, ocioso = null, escala = 3 }) {
  const e = escala, cx = px + 8 * e, base = py + 16 * e - 2;
  const nome = passo === null ? ocioso?.nome : null, f = nome ? ocioso.forca() : 0;
  const op = { dir, sobretudo, piscando };
  let chave;
  if (passo !== null) {
    const q = Math.floor(passo * 12) % 12;
    Object.assign(op, { passo: q / 12, fase: (q / 6) % 1, vento: 1.3 });
    chave = `${dir}|${sobretudo}|p${q}`;
  } else if (nome === "diario") { // ele se vira para a tela e consulta as anotações
    const q = Math.floor(ocioso.t * 12);
    Object.assign(op, { dir: "baixo", fase: (q / 24) % 1, resp: 0.2, ...poseDiario(q / 12) });
    chave = `d${q}|${sobretudo}|${piscando}`;
  } else {
    // respiração: 4 s por ciclo, com o peito; no "fôlego" ele enche bem mais o peito
    const n = 24, ciclo = Math.floor(((t / 4) % 1) * n), sobe = (1 - Math.cos((ciclo / n) * 6.2832)) / 2;
    const fundo = nome === "folego" ? f : 0, vento = nome === "cabelo" ? f : nome === "chamas" ? f * 0.7 : 0;
    const passoResp = fundo ? (1 - Math.cos((ocioso.t / DURACAO.folego) * 2 * 6.2832)) / 2 : 0;
    const resp = Math.round((sobe * 0.75 * (1 - fundo) + passoResp * 2.6 * fundo) * 8) / 8, forte = Math.round((0.7 + vento * 2.4) * 4) / 4;
    const fase = vento > 0 ? (Math.floor(t * 14) % 14) / 14 : ((ciclo / n) * 2) % 1; // com vento forte o cabelo bate mais rápido
    Object.assign(op, { resp, vento: forte, fase, piscando: piscando || (fundo > 0.5 && passoResp > 0.35) });
    chave = `${dir}|${sobretudo}|${op.piscando}|${resp}|${forte}|${fase.toFixed(3)}`;
  }
  const y = Math.round(base), x = Math.round(cx);
  ctx.fillStyle = "rgba(0,0,0,.28)"; // sombra no chão
  for (const [w, h, k] of [[42, 6, -3], [34, 10, -5], [24, 12, -6]]) ctx.fillRect(x - w / 2, y + k + 1, w, h);
  if (nome === "chamas") {
    const g = ctx.createRadialGradient(x, y - 30, 4, x, y - 30, 92);
    g.addColorStop(0, `rgba(255,140,50,${0.34 * f})`); g.addColorStop(0.6, `rgba(150,70,214,${0.16 * f})`); g.addColorStop(1, "rgba(150,70,214,0)");
    ctx.fillStyle = g; ctx.fillRect(x - 92, y - 122, 184, 184);
    chamas(ctx, x, y, t, f, true);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(quadro(op, chave), x - X0, y - Y0);
  if (nome === "chamas") chamas(ctx, x, y, t, f, false);
}
