// Os personagens jogáveis dos Bestiais (as fichas, cores e medidas de cada um estão em herois.js).
// O corpo é o mesmo molde do Yanjiro; muda o que é de cada um: porte, pele, cabelo, olhos, expressão, cicatriz e brincos.
//
// O desenho é montado por formas (músculo, pano, mecha) e vira pixel art com pixels finos: 1 ponto = 1 pixel da tela
// (o mundo usa blocos de 3). Assim ele respira, anda e mexe o cabelo sem precisar de uma folha de quadros.
// Medidas: x = 0 é o meio do corpo, y = 0 é o chão e para cima é negativo.
import { W, H, X0, Y0, Camada, medida, parte, paraCanvas, usarPaleta, vira } from "./pincel.js";
import { HEROIS, DURACAO } from "./herois.js";
import { ELEMENTOS } from "./elementos.js";
export { DURACAO };

let P = HEROIS.yanjiro; // quem está sendo desenhado agora

// ---------- peças ----------
// Mecha do cabelo: sai branca da raiz e a ponta vai de vermelho a amarelo, roxo e preto
function mecha(c, [x, y], [px, py], larg, curvaX, { cores = true, afia = false, tom = "a" } = {}) {
  const dx = px - x, dy = py - y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const em = (t) => { const b = Math.sin(t * Math.PI) * curvaX; return [x + dx * t + nx * b, y + dy * t + ny * b]; };
  const w = (t) => larg * (afia ? (1 - t) ** 1.05 * (1 + 0.5 * t) : (1 - t) ** 0.72);
  const faixa = (cor, a, b, i = -1, j = 1) => {
    const e = [], d = [];
    for (let k = 0; k <= 4; k++) { const t = a + ((b - a) * k) / 4, [mx, my] = em(t); e.push([mx + nx * w(t) * i, my + ny * w(t) * i]); d.push([mx + nx * w(t) * j, my + ny * w(t) * j]); }
    c.poli(cor, [...e, ...d.reverse()]);
  };
  const outra = tom === "b"; // mecha da segunda cor (só para quem tem o cabelo mesclado)
  faixa(outra ? "mec" : "cab", 0, 1);
  faixa(outra ? "mecS" : "cabS", 0.05, P.cabelo.chama ? 0.62 : 0.9, 0.1, 1);
  if (cores && P.cabelo.chama) { faixa("verm", 0.48, 1); faixa("amar", 0.6, 1); faixa("roxo", 0.72, 1); faixa("preto", 0.87, 1); }
}

// Braço por juntas: ombro, cotovelo e punho (o antebraço é maior que o bíceps)
function braco(base, [ox, oy], [cx, cy], [px, py], s, { sobretudo, fundo, aberta, punho } = {}) {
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
    const [b, s1, s2, luz] = sobretudo ? ["sob", "sobS", "sobS2", "sobLuz"] : [pele, "peleS", "peleS2", fundo ? "pele" : "peleLuz"];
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
      if (punho) for (const [a, z, cor] of [[0.46, 1.06, "faixa"], [0.46, 0.54, "faixaS"], [0.98, 1.06, "faixaS"], [0.7, 0.8, "sobLuz"]]) c.poli(cor, [...seg(cx, cy, px, py, [[a, 9], [z, 9]]), ...seg(cx, cy, px, py, [[z, -9], [a, -9]])], true); // bracelete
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
function brincos(base, y, fora = 0) { // na orelha dele
  if (P.brincos) { const x = P.brincos === "direita" ? -11.4 - fora : 9.8 + fora; parte(base, "linha", (c) => { c.ponto("amar", x, y - 5, 2, 2); c.ponto("roxo", x, y - 2, 2, 3); }); }
}
function rostoFrente(base, y, o) {
  const olhar = o.lendo ? 1 : 0, { dentro, fora, fecha, boca } = P.rosto; // sobrancelha (ponta de dentro e de fora), pálpebra e boca
  parte(base, "linhaPele", (c) => { for (const s of [-1, 1]) { c.el("pele", s * 10, y - 8.4, 2.2, 3.4); c.ponto("peleS2", s * 10 - 0.5, y - 9.4, 1, 3, true); } });
  parte(base, "linhaPele", (c) => {
    c.forma("pele", [[-9.4, y - 17], [0, y - 19], [9.4, y - 17], [9.6, y - 9], [8, y - 3.8], [3.6, y + 0.2], [0, y + 0.8], [-3.6, y + 0.2], [-8, y - 3.8], [-9.6, y - 9]]);
    c.som("peleS", [[9.9, y - 15], [7.6, y - 9], [7, y - 4.4], [3, y - 0.8], [0, y - 0.2], [0, y + 2], [6, y + 2], [11, y - 5]]); // lado na sombra e queixo quadrado
    if (!P.cabelo.topo) c.som("peleS", [[-10, y - 18], [10, y - 18], [10, y - 12.6], [5, y - 13], [0, y - 11.8], [-5, y - 13], [-10, y - 12.6]]); // sombra da franja
    c.som("peleS", [[-9.8, y - 7], [-7.8, y - 5.6], [-6, y - 2], [-9, y - 1]]);
    for (const s of [-1, 1]) {
      const e = (l) => vira(s, l).map(([a, b]) => [a, b + y]);
      if (o.piscando) { c.traco("linha", e([[2, -7.6], [4.4, -7], [7, -7.8]])); c.traco("peleS2", e([[2.6, -9.4], [6.6, -9.8]])); }
      else {
        c.poli("branco", e([[1.6, -8.2], [2.8, -9.8], [6.4, -10.2], [7.8, -8.6], [6.6, -6.2], [2.8, -6]]));
        c.poli("olho", e([[3, -10 + olhar], [6.4, -10 + olhar], [6.4, -6], [3, -6]])); // íris amarela brilhante
        c.ponto("linha", s * 4.7 - 0.5 - (s < 0 ? 0 : 0.01), y - 8.6 + olhar, 1, 3);
        c.ponto("olhoLuz", s * 4.7 - 1.5, y - 9.6 + olhar, 1, 1);
        if (fecha) c.poli("peleS", e([[1, -11], [8.6, -11.4], [8.6, -9.8 + fecha], [1.4, -9.4 + fecha]])); // pálpebra mais baixa
        c.traco("linha", e([[1.4, -8.6 + fecha * 0.6], [2.6, -10.2 + fecha], [6.4, -10.8 + fecha], [8.4, -9.4 + fecha * 0.6]])); // cílios
        c.traco("peleS2", e([[2.8, -5.6], [6.2, -5.8]]));
      }
      c.poli("linhaCab", e([[1.4, -11.2 + dentro], [3, -12.2 + dentro], [8.2, -14.2 + fora], [8.8, -12.8 + fora], [3, -10.8 + dentro]])); // sobrancelha firme
      c.poli("cabS2", e([[2.2, -11.6 + dentro], [8, -13.6 + fora], [8.2, -13 + fora], [3, -11.2 + dentro]]));
    }
    c.traco("peleS2", [[1, y - 8], [1.2, y - 5.4], [0, y - 4.6]]); c.ponto("peleLuz", -0.6, y - 7, 1, 2);
    if (o.sorriso) { // sorriso aberto, de quem está desafiando
      c.poli("linha", [[-5, y - 4.4], [5.4, y - 5], [4.4, y - 1.2], [0.4, y - 0.2], [-3.8, y - 1]]);
      c.poli("branco", [[-3.8, y - 3.8], [4.2, y - 4.3], [3.4, y - 1.9], [0.4, y - 1.2], [-2.8, y - 1.8]]);
      c.traco("peleS2", [[-6, y - 5.2], [-5, y - 4.2]]); c.traco("peleS2", [[6.4, y - 5.8], [5.4, y - 4.8]]);
    } else { c.traco("linhaPele", boca.map(([a, k]) => [a, y + k])); c.ponto("peleS2", -1, y - 1, 3, 1); }
  });
  brincos(base, y);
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
  const { alto, grosso, coroa: tons } = P.cabelo;
  lista.forEach(([rx, ry, px, py, w, k, qx, qy, racha = 0.3], i) => parte(base, "linhaCab", (c) => { // cada mecha com o próprio contorno
    if (alto !== 1) { px = rx + (px - rx) * alto; py = ry + (py - ry) * alto; qx = rx + (qx - rx) * alto; qy = ry + (qy - ry) * alto; w *= grosso; } // menos espetado
    const tom = tons[i % tons.length];
    const alt = 0.35 + Math.max(0, -py) / 26, v = VENTO(o, i, alt * 1.2), u = VENTO(o, i + 2, 0.4);
    const meio = [x + rx + (px - rx) * racha, y + ry + (py - ry) * racha]; // onde a ponta se divide em duas
    mecha(c, meio, [x + qx + v * 0.8, y + qy + u], w * (racha > 0.3 ? 0.8 : 0.72), k * 0.4, { afia: true, tom });
    mecha(c, [x + rx, y + ry], [x + px + v, y + py + u], w, k, { afia: true, tom });
  }));
  base.el("cab", x, y - 1.5, 10.6, 12);
}
// Testa livre (Yanjiro e Aeshren): o cabelo nasce no alto e vai para cima; mechas compridas dos lados e, se tiver, só algumas na testa
function topete(base, y, o) {
  const { topo, laterais, soltas = [] } = P.cabelo;
  parte(base, "linhaPele", (c) => c.forma("pele", [[-9, y - 17], [-8, y - 20.4], [0, y - 22.4], [8, y - 20.4], [9, y - 17]]));
  base.poli("pele", [[-8.6, y - 20], [8.6, y - 20], [8.6, y - 15], [-8.6, y - 15]]);
  parte(base, "linhaCab", (c) => c.poli("cab", [[-11.4, y - 10], [-12, y - 18], [-8.4, y - 25], [0, y - 28], [8.4, y - 25], [12, y - 18], [11.4, y - 10], [10, y - 14], [9, y - 18.6], [5, y - 22], [0, y - 21], [-5, y - 22], [-9, y - 18.6], [-10, y - 14]]));
  const m = (l, forca, extra) => l.forEach(([x, k, px, py, w, cv, tom = "a"], i) => parte(base, "linhaCab", (c) => mecha(c, [x, y + k], [px + VENTO(o, i + 5, forca), y + py], w, cv, { tom, ...extra })));
  m(topo, 0.5, { afia: true, cores: !P.cabelo.topoLiso }); m(laterais, 0.7, { afia: true }); m(soltas, 0.4, { cores: false, afia: true });
  base.forma("cab", [[-8.6, y - 20.6], [-7, y - 24.6], [0, y - 27], [7, y - 24.6], [8.6, y - 20.6], [4.6, y - 23], [0, y - 22.2], [-4.6, y - 23]]); // junta as mechas na raiz
  for (const [x, k] of [[-6, -7], [-2.4, -3], [2, 2.6], [5.6, 6.8]]) base.traco("cabS2", [[x, y - 21.6], [k, y - 26]]);
  brincos(base, y, 1.6);
}
function franja(base, y, o) {
  if (P.cabelo.topo) return topete(base, y, o);
  base.forma("cab", [[-11.4, y - 12], [-10.6, y - 20], [0, y - 25.6], [10.6, y - 20], [11.4, y - 12], [6, y - 15.4], [0, y - 15], [-6, y - 15.4]]);
  parte(base, "linhaCab", (c) => {
    const m = P.cabelo.mechasTesta ?? [[-9.4, -17, -11.4, -5, 2.6], [-6.4, -18, -7.6, -10.4, 2.8], [-3, -18.4, -2.2, -9.4, 2.9], [1.4, -18.4, 2.6, -11, 2.8], [5.4, -18, 6.4, -10.6, 2.7], [9.4, -17, 11.4, -4.6, 2.6]];
    const { franja: tons, lado } = P.cabelo;
    m.forEach(([x, b, px, py, w], i) => mecha(c, [x, y + b], [px + VENTO(o, i + 5, 0.5), y + py + (i === 0 || i === 5 ? lado : 0)], w, i < 3 ? 0.8 : -0.8, { cores: i === 0 || i === 5, tom: tons[i] }));
  });
  base.forma("cab", [[-9.6, y - 16.4], [-8, y - 22], [0, y - 25], [8, y - 22], [9.6, y - 16.4], [4, y - 16.6], [-4, y - 16.6]]); // junta as mechas na raiz
  base.som("cabS", [[-8, y - 20], [-4.4, y - 21], [-5, y - 16], [-8, y - 14]]); base.som("cabS", [[3, y - 21], [8, y - 20], [8, y - 15], [4, y - 16]]);
  for (const [a, e] of [[-5.4, -6.4], [-1.4, -2.4], [3, 3.6], [6.6, 7.6]]) base.traco("cabS2", [[a, y - 22], [e, y - 15]]);
  for (const [a, e] of P.cabelo.fios) { base.traco("mec", [[a, y - 23.5], [e, y - 15.5]]); base.traco("mecS", [[a + 1, y - 22.5], [e + 1, y - 15.5]]); }
}

// ---------- de frente ----------
function frente(o) {
  const b = new Camada(), r = o.resp, p = o.passo, alto = p ? Math.abs(Math.cos(p * 6.2832)) * -1.2 : 0; // o corpo sobe e desce andando
  const L = p === null ? 0 : Math.sin(p * 6.2832), y = alto - r * 0.4, yo = y - r * 1.5, yc = y - r * 1.3;
  medida(P.cabeca); coroa(b, 0, -88 + yc, o, P.cabelo.frente ?? COROA); medida(P.corpo);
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
  if (o.sobretudo && P.roupa.camisa) camisaFrente(b, y, yo, r);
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
  const sob = o.sobretudo, manga = mangas(o);
  if (sob) (P.roupa.corte ? roupaFrente : casacoFrente)(b, y, yo, o, L);
  // braços
  const balanco = [L * 3.2, -L * 3.2];
  [-1, 1].forEach((s, i) => {
    const ombro = [s * (18.6 + r * 1.1), -65.5 + yo], k = o.bracos?.[i];
    if (k?.atras) return;
    const cot = k ? [k.c[0], k.c[1] + yo] : [s * (24 + r * 0.9), -53.5 + yo * 0.8 - Math.max(0, balanco[i]) * 0.4], pul = k ? [k.p[0], k.p[1] + yo] : [s * (23.4 + r * 0.6 - Math.abs(balanco[i]) * 0.5), -42 + yo * 0.6 - balanco[i]];
    if (!k) braco(b, ombro, cot, pul, s, manga);
  });
  if (sob) ombreiras(b, yo, r);
  // pescoço já está no torso; cabeça
  const yh = -71.5 + yc + (o.lendo ? 1.2 : 0);
  medida(P.cabeca);
  rostoFrente(b, yh, o);
  franja(b, yh, o);
  medida(P.corpo);
  if (o.bracos) { // braços na frente do corpo (lendo o diário)
    [-1, 1].forEach((s, i) => { const k = o.bracos[i]; if (k && !k.naFrente) braco(b, [s * 18.6, -65.5 + yo], [k.c[0], k.c[1] + yo], [k.p[0], k.p[1] + yo], s, manga); });
    if (sob) ombreiras(b, yo, r);
    if (o.livro) livro(b, o.livro, yo);
    [-1, 1].forEach((s, i) => { const k = o.bracos[i]; if (k?.naFrente) braco(b, [s * 18.6, -65.5 + yo], [k.c[0], k.c[1] + yo], [k.p[0], k.p[1] + yo], s, manga); });
    if (o.camera) camera(b, o.camera[0], o.camera[1] + yo); // por cima das mãos, que seguram dos lados
    if (o.pena) pena(b, o.pena[0], o.pena[1] + yo);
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
  // cicatriz e os pontos dela (o que fica no peito acompanha a respiração)
  if (P.cicatriz) {
    const no = (k) => k + (k > -56 ? y : yo), cic = P.cicatriz.frente.map(([a, k]) => [a, no(k)]);
    c.traco("cicS", cic.map(([a, k]) => [a + 1, k])); c.traco("cic", cic); c.traco("cic", cic.map(([a, k]) => [a, k + 1]));
    for (const [a, h] of P.cicatriz.pontos) { const k = no(h); c.traco("cicS", [[a - 1.6, k - 0.6], [a + 2.2, k + 0.6]]); }
  }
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

// ---------- a roupa de cada um (tecla C); as medidas ficam em herois.js, em "roupa" ----------
// corte: a peça é própria (o sobretudo branco do Yanjiro é o casacoFrente); barra: altura da barra; aba: largura embaixo;
// gola: "larga", "curva" (pontas viradas para fora) ou "alta"; camisa, capuz, ombreiras; mangas: false deixa os braços de fora, com braceletes
const mangas = (o) => ({ sobretudo: o.sobretudo && P.roupa.mangas !== false, punho: o.sobretudo && P.roupa.mangas === false });
function camisaFrente(b, y, yo, r) {
  const g = r * 1.2;
  parte(b, "linhaSob", (c) => {
    c.poli("cam", [[-5.6, -73 + yo], [0, -68.6 + yo], [5.6, -73 + yo], [13, -70 + yo], [19 + g, -66 + yo], [18 + g, -58 + yo], [15.6 + g * 0.8, -52 + y], [11.8, -45 + y], [11.4, -40 + y], [-11.4, -40 + y], [-11.8, -45 + y], [-15.6 - g * 0.8, -52 + y], [-18 - g, -58 + yo], [-19 - g, -66 + yo], [-13, -70 + yo]]);
    for (const s of [-1, 1]) {
      const e = (l) => vira(s, l);
      c.som("camLuz", e([[3, -66 + yo], [8, -66.6 + yo], [9.4, -62 + yo], [4, -60 + yo]])); // o peito marca no pano
      c.traco("camS", e([[1, -56.6 + yo], [6, -55 + yo], [12 + g, -57 + yo]])); c.traco("camS", e([[2, -48 + y], [6, -46 + y]])); c.traco("camLuz", e([[3, -52 + y], [7, -50.6 + y]]));
      c.traco("camLuz", e([[0.6, -68 + yo], [5.4, -72 + yo]]));
    }
    c.traco("camS", [[0, -66 + yo], [0, -42 + y]]);
  });
}
function roupaFrente(b, y, yo, o, L) {
  const { barra, aba, gola } = P.roupa, curta = barra < -36, B = curta ? barra + y : barra, meio = (B - 40) / 2;
  for (const s of [-1, 1]) parte(b, "linhaSob", (c) => {
    const v = curta ? 0 : (VENTO(o, s, 1.2) + L * 1.2) * s, e = (l) => vira(s, l);
    const dentro = [[4.6, -74 + yo], [9.4, -66 + yo], [9.6, -52 + y], ...(curta ? [[10, B]] : [[10, -40 + y], [9.6 + v * 0.6, meio], [8.6 + v, B]])];
    const fora = [...(curta ? [[aba, B]] : [[aba + v, B], [(aba + 15.4) / 2 + 1 + v * 0.6, meio], [15.6, -42 + y]]), [17, -54 + y], [20.6, -66 + yo], [13, -71.6 + yo], [7, -76 + yo]];
    c.poli("sob", e([...dentro, ...fora]));
    c.som("sobS", e([[16.4, -60 + y], [13.4, -46 + y], [aba - 3.4 + v, B], [aba + 5 + v, B], [22, -58 + y]]));
    c.traco("sobLuz", e([[12.6, -67 + yo], [13.4, -58 + yo], [12.4, -50 + y]]));
    if (!curta) { c.traco("sobS2", e([[13.6, -40 + y], [13.6 + v * 0.5, meio], [14 + v, B - 2]])); c.traco("sobS2", e([[14.6, -50 + y], [11.6, -45 + y]])); }
    c.poli("faixa", e([...dentro, [dentro.at(-1)[0] + 2.4, B], ...(curta ? [] : [[12 + v * 0.6, meio]]), [12, -42 + y], [11.8, -52 + y], [11.8, -66 + yo], [7, -75.6 + yo]]), true); // beirada da abertura
    c.poli("faixa", e([[4, B - 2.4], [aba + 6 + v, B - 2.4], [aba + 6 + v, B + 1], [4, B + 1]]), true); // barra
    if (P.roupa.costura) for (const k of [-60, -54, -48]) c.ponto("faixaS", s * 10.6 - 0.5, k + y, 1, 2, true);
  });
  for (const s of [-1, 1]) golaDe(b, gola, (l) => vira(s, l).map(([a, k]) => [a, k + yo]));
}
function golaDe(b, gola, e) {
  parte(b, "linhaSob", (c) => {
    if (gola === "curva") { // sobe do lado do pescoço e a ponta vira para fora
      c.forma("faixa", e([[4.4, -72], [6.4, -77.4], [11, -79], [15.4, -81.4], [19.6, -80.4], [18.4, -76.6], [14.6, -73.4], [12, -68.4], [9, -65.4]]));
      c.forma("sob", e([[6, -71.6], [7.6, -75.6], [11.4, -77], [15.4, -78.8], [17, -78.2], [13.4, -74.4], [10.8, -69.6], [9, -67.6]]), true); c.traco("sobLuz", e([[8, -74], [12, -75.6]]));
    } else if (gola === "alta") {
      c.forma("faixa", e([[4, -69], [6, -79], [11, -80], [13.6, -74], [11, -67.4], [7.6, -64.6]])); c.forma("sob", e([[5.4, -69], [7, -76.8], [11, -77.6], [12, -73.4], [10, -68], [7.4, -66.4]]), true); c.traco("sobS2", e([[8.6, -76], [8.4, -68]]));
    } else if (gola === "larga") { // lapela grande
      c.poli("faixa", e([[4.6, -76], [10, -79], [15.6, -73], [15, -65], [12, -66], [10.4, -55], [8.4, -64]])); c.poli("faixaS", e([[4.6, -76], [7, -76], [11, -67], [10.4, -55], [8.4, -64]]), true); c.traco("sobLuz", e([[10, -77], [14.4, -72.4], [14, -66]]));
    } else c.poli("faixa", e([[4.6, -75], [8.6, -75.4], [12, -69], [10.6, -62], [9, -64]]));
  });
}
function ombreiras(b, yo, r, lado = 0) { // placas de pedra nos ombros. lado: de perfil é uma só
  if (!P.roupa.ombreiras) return;
  for (const s of lado ? [1] : [-1, 1]) parte(b, "linha", (c) => {
    const e = (l) => vira(s, l).map(([a, k]) => [lado ? (a - 19) * 0.86 - 1 : a + s * r, k + yo]);
    c.poli("pedra", e([[11, -69], [14, -74.6], [21, -76], [27, -71], [28, -63.6], [22, -60.6], [14.6, -63]]));
    c.poli("pedraS", e([[20, -68], [29, -72], [29, -62], [22, -59], [13, -62], [15, -65]]), true); c.poli("pedraLuz", e([[13, -70], [15, -74], [20.6, -75], [19, -69.6]]), true);
    c.traco("linha", e([[20, -68.4], [22.6, -64.6], [21, -61]])); c.traco("linha", e([[20, -68.4], [25.4, -70.6]]));
  });
}
function capuz(b, yo) { // caído nas costas
  parte(b, "linhaSob", (c) => {
    const e = (l) => l.map(([a, k]) => [a, k + yo]);
    c.forma("sob", e([[-11, -77], [0, -79], [11, -77], [13.6, -69], [8, -60], [0, -54.6], [-8, -60], [-13.6, -69]]));
    c.som("sobS2", e([[-8, -75], [8, -75], [8.6, -69], [4, -63.6], [0, -61], [-4, -63.6], [-8.6, -69]])); c.som("sobS", e([[9, -76], [15, -70], [8, -58], [0, -53], [5, -62]]));
    c.traco("faixa", e([[-10.6, -73], [-9.6, -67.6], [-4.6, -61.6], [0, -59], [4.6, -61.6], [9.6, -67.6], [10.6, -73]]));
  });
}
function roupaCostas(b, y, yo, o, L) {
  const { barra, aba } = P.roupa, curta = barra < -36, B = curta ? barra + y : barra, meio = (B - 40) / 2;
  parte(b, "linhaSob", (c) => {
    const v = curta ? 0 : VENTO(o, 1, 1.3) + L * 1.2, m = (aba + 15.4) / 2 + 1;
    const baixo = curta ? [[aba, B], [-aba, B]] : [[15.6, -42 + y], [m + v, meio], [aba + v * 1.4, B], [0.8 + v, B + 1], [0, meio - 3], [-0.8 + v, B + 1], [-aba + v * 1.4, B], [-m + v, meio], [-15.6, -42 + y]];
    c.poli("sob", [[-7, -76 + yo], [7, -76 + yo], [13, -71.6 + yo], [20.6, -66 + yo], [17.4, -54 + y], ...baixo, [-17.4, -54 + y], [-20.6, -66 + yo], [-13, -71.6 + yo]]);
    c.som("sobS", [[17, -60 + y], [11, -46 + y], [aba - 5 + v, B], [aba + 6 + v, B], [22, -60 + y]]); c.som("sobS", [[-3, -60 + y], [3, -60 + y], [1.6, -46 + y], [0, -42 + y], [-1.6, -46 + y]]);
    for (const s of [-1, 1]) { c.traco("sobLuz", [[s * 13, -66 + yo], [s * 12, -56 + y]]); c.traco("sobS2", [[s * 9, -64 + y], [s * 7, -50 + y]]); if (!curta) c.traco("sobS2", [[s * 9, -40 + y], [s * 10 + v, B - 2]]); }
    c.poli("faixa", [[-26, B - 2.6], [26, B - 2.6], [26, B + 2], [-26, B + 2]], true);
    if (P.roupa.costura) { c.traco("faixa", [[-14, -43 + y], [14, -43 + y]]); c.traco("faixaS", [[-14, -42 + y], [14, -42 + y]]); }
    if (!curta) c.traco("sobS2", [[0, -40 + y], [0, meio - 3], [v, B]]);
  });
  if (P.roupa.gola === "curva" || P.roupa.gola === "larga") for (const s of [-1, 1]) parte(b, "linhaSob", (c) => { // a gola vista por trás
    const p = P.roupa.gola === "curva" ? [[0, -79], [9, -79], [15.4, -81.4], [19.4, -80], [15, -74.6], [10, -71], [0, -70]] : [[0, -79], [10, -79], [15, -73], [9, -69.6], [0, -68.6]];
    c.poli("sob", vira(s, p).map(([a, k]) => [a, k + yo])); c.traco("faixa", vira(s, p.slice(1).reverse()).map(([a, k]) => [a, k + yo + (k > -72 ? -1 : 0.6)]));
  });
}
function roupaPerfil(b, y, yo, g, o, anda) {
  const { barra, aba, gola, camisa } = P.roupa, curta = barra < -36, B = curta ? barra + y : barra, meio = (B - 40) / 2, v = curta ? 0 : VENTO(o, 1, 1.4) - (anda ? 4.5 : 0);
  if (camisa) parte(b, "linhaSob", (c) => {
    c.poli("cam", [[2, -72 + yo], [8.4, -71 + yo], [12.4 + g, -66 + yo], [14 + g, -60 + yo], [12 + g * 0.7, -54.4 + yo], [10.8, -47 + y], [0, -47 + y]]); c.traco("camS", [[4, -56 + yo], [11 + g, -58 + yo]]); c.som("camLuz", [[6, -66 + yo], [9.6 + g, -65 + yo], [9.6 + g, -61 + yo], [6, -61 + yo]]);
  });
  parte(b, "linhaSob", (c) => {
    const k = aba - 18; // sobra de pano
    c.poli("sob", [[-5, -77 + yo], [3, -75 + yo], [5, -66 + yo], [5, -52 + y], ...(curta ? [[4.8, B], [-9.4, B]] : [[4.4, -40 + y], [4 + v * 0.5, meio], [3 + v, B], [-14 - k + v * 1.5, B], [-11.6 - k * 0.6 + v * 0.8, meio], [-9, -42 + y]]), [-11.6, -55 + y], [-11.8, -66 + yo], [-8.6, -71 + yo]]);
    c.som("sobS", [[-13, -60 + y], [-6, -56 + y], [-5, -42 + y], [-7 + v, B], [-22 + v * 1.4, B], [-12, -42 + y]]);
    if (!curta) { c.traco("sobS2", [[-2, -42 + y], [-3 + v, B - 2]]); c.traco("sobS2", [[-8.4, -46 + y], [-3, -43 + y]]); }
    c.poli("faixa", [[2, -74.6 + yo], [6, -74.6 + yo], [6, -40 + y], [7 + v, B], [0.8 + v, B], ...(curta ? [] : [[1.8 + v * 0.5, meio]]), [2.4, -42 + y], [2.4, -66 + yo]], true);
    c.poli("faixa", [[-30, B - 2.4], [12, B - 2.4], [12, B + 2], [-30, B + 2]], true);
  });
  const e = (l) => l.map(([a, k]) => [a, k + yo]);
  if (P.roupa.capuz) parte(b, "linhaSob", (c) => { c.forma("sob", e([[-2, -78], [-9, -77], [-15.4, -71], [-15, -62], [-10.6, -59.6], [-7, -66]])); c.som("sobS2", e([[-4, -76], [-9, -74], [-12, -69], [-8, -68]])); c.traco("faixa", e([[-4, -75], [-9, -69], [-10, -62]])); });
  parte(b, "linhaSob", (c) => {
    if (gola === "curva") { c.forma("faixa", e([[-9, -72], [-13, -78], [-11, -81.4], [-6, -78], [2, -76], [8, -80], [12, -79.4], [10, -74.4], [5, -68.6], [-3, -69]])); c.forma("sob", e([[-7.6, -72], [-10.6, -77.6], [-5.6, -75.4], [2, -73.6], [8, -77.2], [4.6, -71], [-3, -70.6]]), true); }
    else if (gola === "alta") { c.poli("faixa", e([[-8, -70], [-7, -79], [6, -78], [6.6, -69], [2, -66.6]])); c.poli("sob", e([[-7, -70], [-6, -76.6], [4.6, -75.6], [5, -69.6], [1.6, -68.2]]), true); }
    else if (gola === "larga") { c.poli("faixa", e([[-8, -78], [0, -76.4], [7.6, -69], [7, -61], [4.6, -56], [1.6, -66], [-6, -71]])); c.traco("sobLuz", e([[-6, -76.6], [0, -74.6], [6, -68]])); }
    else c.poli("faixa", e([[-6, -76], [3, -74.6], [5.4, -67], [2, -66], [-5, -72]]));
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

function camera(b, x, y, lado = false) { // de frente a lente aparece; de lado ela aponta para onde ele olha
  parte(b, "linha", (c) => {
    if (lado) { c.poli("cam", [[x - 4, y - 5], [x + 3, y - 5], [x + 3, y + 5], [x - 4, y + 5]]); c.poli("camS", [[x + 3, y - 3], [x + 8, y - 4], [x + 8, y + 4], [x + 3, y + 3]]); c.ponto("lente", x + 7, y - 2, 1, 4); c.ponto("camLuz", x - 3, y - 4, 5, 1); c.ponto("camS", x - 2, y - 7, 4, 2); return; }
    c.poli("cam", [[x - 8, y - 5], [x + 8, y - 5], [x + 8, y + 6], [x - 8, y + 6]]); c.poli("camS", [[x - 8, y + 3], [x + 8, y + 3], [x + 8, y + 6], [x - 8, y + 6]]);
    c.ponto("camLuz", x - 7, y - 4, 14, 1); c.ponto("camS", x - 3, y - 7, 6, 2); c.ponto("verm", x + 5, y - 3, 2, 2);
    c.el("camS", x, y + 0.6, 4.4, 4.4); c.el("lente", x, y + 0.6, 2.7, 2.7); c.ponto("branco", x - 1.4, y - 1, 1.4, 1.4);
  });
}
function pena(b, x, y) { parte(b, "linha", (c) => { c.poli("pena", [[x, y], [x + 1.6, y - 1], [x + 6, y - 11], [x + 3, y - 10]]); c.ponto("tinta", x - 0.5, y - 0.5, 1.6, 1.6); }); }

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
  const manga = mangas(o);
  if (sob && P.roupa.corte) roupaCostas(b, y, yo, o, L);
  else if (sob) parte(b, "linhaSob", (c) => {
    const v = VENTO(o, 1, 1.3) + L * 1.2;
    c.poli("sob", [[-7, -76 + yo], [7, -76 + yo], [13, -71.6 + yo], [20.6, -66 + yo], [17.4, -54 + y], [15.4, -42 + y], [18 + v, -24], [18.6 + v * 1.4, -8], [0.8 + v, -7], [0, -26], [-0.8 + v, -7], [-18.6 + v * 1.4, -8], [-18 + v, -24], [-15.4, -42 + y], [-17.4, -54 + y], [-20.6, -66 + yo], [-13, -71.6 + yo]]);
    c.som("sobS", [[17, -60 + y], [11, -46 + y], [13 + v, -9], [22 + v, -9], [22, -60 + y]]); c.som("sobS", [[-3, -58 + y], [3, -58 + y], [2, -40 + y], [4 + v, -9], [-3 + v, -9], [-2, -40 + y]]);
    for (const s of [-1, 1]) { c.traco("sobS2", [[s * 9, -64 + y], [s * 7, -50 + y]]); c.traco("sobS2", [[s * 9, -40 + y], [s * 10 + v, -10]]); c.traco("sobS2", [[s * 14.6, -45 + y], [s * 8, -42 + y]]); }
    c.poli("faixa", [[-22 + v, -11.6], [22 + v, -11.6], [22 + v, -9.6], [-22 + v, -9.6]], true); // barra roxa
    c.traco("sobS2", [[0, -40 + y], [0, -26], [v, -8]]);
  });
  [-1, 1].forEach((s, i) => { const m = o.bracos?.[i]; if (m) return braco(b, [s * (18.6 + r), -65.5 + yo], [m.c[0], m.c[1] + yo], [m.p[0], m.p[1] + yo], s, manga); const k = -L * s * 3.2; braco(b, [s * (18.6 + r), -65.5 + yo], [s * (24 + r * 0.9), -53.5 + yo * 0.8], [s * (23.4 - Math.abs(k) * 0.5), -42 + yo * 0.6 - k], s, manga); });
  if (sob) { ombreiras(b, yo, r); if (P.roupa.capuz) capuz(b, yo); }
  // cabelo: mais liso atrás, cai até o começo das costas
  const yh = -71.5 + y - r * 1.3;
  medida(P.cabeca);
  parte(b, "linhaPele", (c) => { for (const s of [-1, 1]) c.el("pele", s * 10, yh - 8.4, 2.2, 3.4); });
  if (P.brincos) { const x = P.brincos === "direita" ? 9.6 : -11.4; parte(b, "linha", (c) => { c.ponto("amar", x, yh - 5, 2, 2); c.ponto("roxo", x, yh - 2, 2, 3); }); }
  coroa(b, 0, -88 + y - r * 1.3, o, P.cabelo.frente ?? COROA);
  const cu = P.cabelo.corta ?? (P.cabelo.nuca < 0.6 ? 5.5 : 0); // cabelo curto: a nuca aparece; negativo: desce pelas costas
  parte(b, "linhaCab", (c) => {
    c.forma("cab", [[-10.8, yh - 12], [0, yh - 14], [10.8, yh - 12], [10, yh - 4 - cu], [6, yh + 1 - cu], [0, yh + 2 - cu], [-6, yh + 1 - cu], [-10, yh - 4 - cu]]);
    [[-8, -9.4, 5], [-4.4, -5, 8], [-0.6, 0.4, 9.6], [3.6, 5, 7.6], [7.6, 9.6, 4.6]].forEach(([x, px, py], i) => mecha(c, [x, yh - 6], [px + VENTO(o, i, 0.7), yh + py * P.cabelo.nuca - cu], 3.6, i < 2 ? 0.8 : -0.8, { tom: P.cabelo.tras[i] }));
  });
  b.forma("cab", [[-10.6, yh - 10], [-10, yh - 20], [0, yh - 25.6], [10, yh - 20], [10.6, yh - 10], [0, yh - 6]]);
  {
    const c = b;
    c.som("cabS", [[4, yh - 22], [10, yh - 14], [9, yh - 5], [6, yh - 6], [6, yh - 14]]); c.som("cabS", [[-7, yh - 13], [-4, yh - 12], [-4, yh - 4], [-7, yh - 5]]);
    for (const [a, e] of [[-6, -7], [-2, -2.6], [2.4, 2.8], [6.4, 7]]) c.traco("cabS2", [[a * 0.6, yh - 24], [a, yh - 13], [e, yh - 3 - cu]]);
    if (P.cabelo.tras.includes("b")) for (const [a, e] of P.cabelo.fios) { c.traco("mec", [[a * 0.7, yh - 23], [a, yh - 13], [e, yh - 4 - cu]]); c.traco("mecS", [[a * 0.7 + 1, yh - 22], [a + 1, yh - 13], [e + 1, yh - 4 - cu]]); }
  }
  return b;
}

// ---------- de lado (olhando para a direita; para a esquerda é espelhado, com a cicatriz e sem os brincos) ----------
function perfil(o) {
  const b = new Camada(), r = o.resp, p = o.passo, esq = o.dir === "esquerda", anda = p !== null, sob = o.sobretudo, manga = mangas(o);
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
  braco(b, [2 + g * 0.4, -64.5 + yo], [1 + bal * 7, -53 + yo], [6 + bal * 13, -43.6 + yo - Math.abs(bal) * 3], -1, { ...manga, fundo: true });
  perna(f1 + 0.5, true);
  if (sob && (P.roupa.barra ?? -8) > -20) parte(b, "linhaSob", (c) => { const v = VENTO(o, 1, 1.2) - (anda ? 4 : 0); c.poli("sobS2", [[-8, -50 + y], [8, -50 + y], [9 + v * 0.3, -9], [-13 + v, -9]]); });
  perna(f1, false);
  parte(b, "linhaPele", (c) => {
    c.forma("pele", [[-3.4, -77 + yo], [5.4, -76 + yo], [7, -71 + yo], [11 + g, -66 + yo], [12.6 + g, -60 + yo], [10.6 + g * 0.7, -55 + yo], [9.4, -48 + y], [8.8, -40 + y], [-7.4, -40 + y], [-7.4, -46 + y], [-10, -55 + y], [-10.4, -64 + yo], [-7.6, -70 + yo]]);
    c.som("peleS", [[-12, -66 + yo], [-7, -62 + yo], [-6, -52 + y], [-3.6, -40 + y], [-12, -40 + y]]);
    c.som("peleS", [[2, -56.4 + yo], [8, -55 + yo], [12.6 + g, -58 + yo], [10.6, -52 + yo], [4, -52 + yo]]); c.traco("peleS2", [[3, -56 + yo], [8, -55 + yo], [12 + g, -58.4 + yo]]);
    c.som("peleLuz", [[5, -66 + yo], [9 + g, -65.4 + yo], [10 + g, -61 + yo], [6, -61 + yo]]); c.ponto("peleS2", 10 + g, -59.4 + yo, 1, 1);
    c.som("peleS", [[-2, -75 + yo], [6, -74 + yo], [6, -71 + yo], [0, -71 + yo]]);
    for (const l of [-51, -47.6, -44.4]) c.traco("peleS2", [[6, l + y], [9, l - 0.4 + y]]); c.traco("peleS2", [[5.4, -53 + y], [5.8, -42 + y]]); for (const l of [-53, -50]) c.traco("peleS2", [[0, l + y], [3, l + 1.2 + y]]);
    if (P.cicatriz && (esq === (P.cicatriz.vista !== "direita") || P.cicatriz.doisLados)) { const k = P.cicatriz.lado.map(([u, w]) => [u, w + (w > -56 ? y : yo)]); c.traco("cicS", k.map(([u, w]) => [u - 1, w])); c.traco("cic", k); c.traco("cic", k.map(([u, w]) => [u, w + 1])); }
  });
  parte(b, "linhaLaco", (c) => {
    c.forma("laco", [[-8, -46 + y], [9.6, -46.6 + y], [10, -40.4 + y], [-8, -40 + y]]); c.som("lacoS", [[-9, -41.6 + y], [11, -42 + y], [11, -38 + y], [-9, -38 + y]]); c.traco("lacoLuz", [[-6.6, -44.6 + y], [8.4, -45 + y]]);
    const v = VENTO(o, 1, 0.9) - bal * 1.2 - (anda ? 2 : 0); c.poli("laco", [[6.4, -42 + y], [9.8, -42 + y], [10.6 + v, -28 + y], [8.6 + v, -29.6 + y], [6.6 + v, -28 + y]]); c.traco("lacoLuz", [[8.2, -40 + y], [8.8 + v, -30 + y]]);
    c.forma("laco", [[6.4, -45.4 + y], [10.8, -45.4 + y], [11, -40.6 + y], [6.6, -40.6 + y]]);
  });
  if (sob && P.roupa.corte) roupaPerfil(b, y, yo, g, o, anda);
  else if (sob) parte(b, "linhaSob", (c) => {
    const v = VENTO(o, 1, 1.4) - (anda ? 4.5 : 0);
    c.poli("sob", [[-5, -77 + yo], [3, -75 + yo], [5, -66 + yo], [5, -52 + y], [4.4, -40 + y], [4 + v * 0.5, -24], [3 + v, -8], [-14 + v * 1.5, -8], [-11.6 + v * 0.8, -24], [-9, -42 + y], [-11.6, -55 + y], [-11.8, -66 + yo], [-8.6, -71 + yo]]);
    c.som("sobS", [[-13, -60 + y], [-6, -56 + y], [-5, -40 + y], [-7 + v, -9], [-18 + v * 1.4, -9], [-12, -40 + y]]); c.traco("sobS2", [[-2, -42 + y], [-3 + v, -10]]); c.traco("sobS2", [[-8.4, -46 + y], [-3, -43 + y]]);
    c.poli("faixa", [[1.6, -74.6 + yo], [6, -74.6 + yo], [6, -40 + y], [6 + v, -8], [0.4 + v, -8], [1.4 + v * 0.5, -24], [1.8, -40 + y], [2, -66 + yo]], true); c.traco("faixaS", [[2, -66 + yo], [1.8, -40 + y], [1.4 + v * 0.5, -24], [0.6 + v, -9]]);
    c.forma("branco", [[-6.6, -77.6 + yo], [-1, -76 + yo], [5, -69 + yo], [1, -67 + yo], [-5, -72 + yo]]);
  });
  // cabeça de perfil
  medida(P.cabeca);
  coroa(b, cabX - 1, -88 + y - r * 1.3, o, P.cabelo.deLado ?? COROA_LADO);
  parte(b, "linhaPele", (c) => {
    c.forma("pele", [[cabX - 7, yh - 16], [cabX + 6, yh - 18], [cabX + 8.4, yh - 12.6], [cabX + 8.4, yh - 9.6], [cabX + 10, yh - 6.4], [cabX + 8.8, yh - 5], [cabX + 9.4, yh - 3], [cabX + 8.4, yh - 0.4], [cabX + 5.4, yh + 0.8], [cabX - 2, yh - 2.4], [cabX - 6, yh - 6]]);
    c.som("peleS", [[cabX - 7, yh - 8], [cabX - 1, yh - 5], [cabX + 5, yh - 1], [cabX + 5, yh + 2], [cabX - 7, yh]]); c.som("peleS", [[cabX - 6, yh - 18], [cabX + 10, yh - 18], [cabX + 9, yh - 13], [cabX + 2, yh - 13.4], [cabX - 6, yh - 12]]);
    if (o.piscando) c.traco("linha", [[cabX + 4, yh - 7.6], [cabX + 7.6, yh - 7.6]]);
    else { c.poli("branco", [[cabX + 3.4, yh - 9.6], [cabX + 8, yh - 9.8], [cabX + 8, yh - 6.4], [cabX + 4, yh - 6.4]]); c.poli("olho", [[cabX + 5.4, yh - 9.8], [cabX + 8, yh - 9.8], [cabX + 8, yh - 6.2], [cabX + 5.4, yh - 6.2]]); c.ponto("linha", cabX + 6.4, yh - 8.6, 1, 2); c.traco("linha", [[cabX + 3, yh - 9.6], [cabX + 5, yh - 10.6], [cabX + 8.4, yh - 10]]); }
    if (P.rosto.fecha && !o.piscando) c.poli("peleS", [[cabX + 3, yh - 10.4], [cabX + 8.4, yh - 10.4], [cabX + 8.4, yh - 9.6 + P.rosto.fecha], [cabX + 3.4, yh - 9.6 + P.rosto.fecha]], true);
    c.poli("linhaCab", [[cabX + 2.4, yh - 13.6], [cabX + 9, yh - 11.8], [cabX + 8.6, yh - 10.6], [cabX + 2.6, yh - 12]]);
    c.traco("linhaPele", [[cabX + 5.6, yh - 2.8], [cabX + 9, yh - 3]]); c.ponto("peleS2", cabX + 8.6, yh - 5.4, 1, 1);
  });
  parte(b, "linhaPele", (c) => { c.el("pele", cabX - 3.4, yh - 8, 2.3, 3.4); c.traco("peleS2", [[cabX - 3, yh - 9.6], [cabX - 4, yh - 7.6], [cabX - 3, yh - 6.6]]); });
  if (P.brincos && esq === (P.brincos === "esquerda")) parte(b, "linha", (c) => { c.ponto("amar", cabX - 4.6, yh - 4.6, 2, 2); c.ponto("roxo", cabX - 4.6, yh - 1.6, 2, 3); });
  if (P.cabelo.topo) { // testa livre
    const { topoLado, lateraisLado, soltasLado = [] } = P.cabelo, e = (l) => l.map(([a, k]) => [a + cabX, k + yh]);
    parte(b, "linhaPele", (c) => c.forma("pele", e([[1, -16], [1, -21], [5.4, -22], [8, -19], [8.4, -16]])));
    b.poli("pele", e([[1, -19.6], [7.6, -19.6], [8, -14], [1, -14]]));
    parte(b, "linhaCab", (c) => c.poli("cab", e([[-11, -9], [-11.6, -18], [-8, -25], [-1, -28], [5, -26], [7.6, -21.6], [4, -20.6], [2.4, -16], [-0.4, -13], [-1.4, -10], [-6, -7]])));
    const m = (l, forca, extra) => l.forEach(([x, k, px, py, w, cv, tom = "a"], i) => parte(b, "linhaCab", (c) => mecha(c, [cabX + x, yh + k], [cabX + px + VENTO(o, i + 4, forca), yh + py], w, cv, { tom, ...extra })));
    m(topoLado, 0.5, { afia: true, cores: !P.cabelo.topoLiso }); m(lateraisLado, 0.7, { afia: true }); m(soltasLado, 0.4, { cores: false, afia: true });
    b.forma("cab", e([[-9, -16], [-7, -23], [-1, -26], [4.4, -24], [6, -21.6], [2, -20], [-1, -15], [-5, -12]]));
    for (const [u, w, a, k] of [[3.4, -21.4, 1, -25.4], [0, -18, -4, -24], [-3, -14, -8, -20]]) b.traco("cabS2", e([[u, w], [a, k]]));
    if (P.cabelo.tras.includes("b")) b.traco("mec", e([[1.4, -19], [-2, -25]]));
    if (P.brincos && esq === (P.brincos === "esquerda")) parte(b, "linha", (c) => { c.ponto("amar", cabX - 4.6, yh - 4.6, 2, 2); c.ponto("roxo", cabX - 4.6, yh - 1.6, 2, 3); });
  } else {
  parte(b, "linhaCab", (c) => {
    (P.cabelo.mechasLado ?? [[5, -18, 9.6, -9.6, 2.7], [1.6, -17.6, 5, -10.6, 2.8], [-2.4, -15.6, -0.6, -5, 2.8], [-7, -14, -8, -1, 3.4], [-9.4, -12, -12, 2.6, 3.4]]).forEach(([x, k, px, py, w], i) => mecha(c, [cabX + x, yh + k], [cabX + px + VENTO(o, i + 4, 0.5), yh + (i > 2 ? py * P.cabelo.nuca - (P.cabelo.nuca < 0.6 ? 6.5 : 0) : py)], w, i < 3 ? -0.7 : 0.8, { cores: i > 1, tom: P.cabelo.perfil[i] }));
  });
  b.forma("cab", [[cabX - 11, yh - 11], [cabX - 9.6, yh - 20], [cabX - 1, yh - 25.6], [cabX + 6, yh - 21], [cabX + 7.6, yh - 16.4], [cabX + 2, yh - 16], [cabX - 3, yh - 13], [cabX - 7, yh - 9]]);
  b.som("cabS", [[cabX - 9, yh - 18], [cabX - 4, yh - 20], [cabX - 5, yh - 13], [cabX - 9, yh - 10]]);
  for (const [u, w, a, k] of [[1, -24, 3, -17], [-3, -23, -2, -15], [-6, -21, -6.4, -11]]) b.traco("cabS2", [[cabX + u, yh + w], [cabX + a, yh + k]]);
  if (P.cabelo.tras.includes("b")) for (const [u, w, a, k] of [[-1, -24, 1, -16.6], [-6, -22, -6.4, -10]]) { b.traco("mec", [[cabX + u, yh + w], [cabX + a, yh + k]]); b.traco("mecS", [[cabX + u - 1, yh + w + 1], [cabX + a - 1, yh + k]]); }
  }
  medida(P.corpo);
  // braço da frente
  const mao = o.mira; // 0..1: a câmera na altura dos olhos
  if (mao) { camera(b, 6 + mao * 11, -48 - mao * 29 + yo, true); braco(b, [-1 + g * 0.3, -64.5 + yo], [2 + mao * 5, -52.6 - mao * 3 + yo], [6 + mao * 7, -43 - mao * 29 + yo], -1, manga); }
  else braco(b, [-1 + g * 0.3, -64.5 + yo], [-3 - bal * 8, -52.6 + yo], [1.6 - bal * 13, -41.6 + yo - Math.abs(bal) * 3], -1, manga);
  if (sob) ombreiras(b, yo, r, 1);
  return b;
}

// ---------- animações de quando ele está parado ----------
const suave = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const entre = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Braços e livro em cada momento de olhar o diário: mão no bolso, tira, abre, lê virando folhas, fecha e guarda
function poseDiario(t, D = DURACAO.diario) {
  const SOLTO = [[-24, -53.5], [-23.4, -42]], BOLSO = [[-25.6, -53], [-13.6, -38]], LENDO = [[-22.6, -52], [-9.4, -52.6]], SOLTA = [[24, -53.5], [23.4, -42]], APOIA = [[22.6, -52], [9.4, -52.6]];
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

// Registro de um bilhete: olha o mural (0 a 1,4 s), saca a câmera virado para a tela, mira no mural e fotografa (3,2 s), e escreve no diário (4 s em diante)
export const REGISTRO = { camera: 1.4, mira: 2.4, foto: 3.2, diario: 4 };
function poseRegistro(t, dir) {
  const R = REGISTRO, v = { vento: 0.8 };
  if (t < R.camera) return { ...v, dir, desce: t > 0.35 && t < 0.95 ? -1 : 0 }; // estica o corpo para ler melhor
  if (t < R.mira) { // a mão vai ao bolso e volta com a câmera
    const k = t - R.camera, q = suave((k - 0.35) / 0.45), bolso = suave(k / 0.3);
    const a = q > 0 ? { c: entre([-25.6, -53], [-23, -53], q), p: entre([-13.6, -38], [-10, -54], q) } : { c: entre([-24, -53.5], [-25.6, -53], bolso), p: entre([-23.4, -42], [-13.6, -38], bolso) };
    return { ...v, dir: "baixo", bracos: [{ ...a, naFrente: q > 0 }, { c: entre([24, -53.5], [23, -53], q), p: entre([23.4, -42], [10, -54], q), naFrente: q > 0.5 }], camera: q > 0 ? [a.p[0] + 10 * q, a.p[1] - 2] : null };
  }
  if (t < R.diario) { // mirando: sobe, segura e abaixa
    const q = suave((t - R.mira) / 0.35) * (1 - suave((t - R.diario + 0.35) / 0.35));
    if (dir === "esquerda" || dir === "direita") return { ...v, dir, mira: Math.max(0.05, q) };
    const alto = (s) => ({ c: entre([s * 24, -53.5], [s * 26, -62], q), p: entre([s * 10, -54], [s * 11, -76], q), naFrente: true });
    return { ...v, dir, bracos: [alto(-1), alto(1)], camera: [0, -56 - 23 * q] };
  }
  const D = DURACAO.registro - R.diario, k = t - R.diario, p = poseDiario(k, D); // o mesmo livro de ler, agora com a pena
  const e = suave((k - 1.7) / 0.3) * (1 - suave((k - D + 2) / 0.3));
  if (e > 0 && p.livro) { const x = -8 + ((k * 1.6) % 1) * 7, y = -61 + Math.sin(k * 30) * 0.9; p.bracos[0] = { c: entre(p.bracos[0].c, [-24, -55], e), p: entre(p.bracos[0].p, [x + 1, y - 2], e), naFrente: false }; if (e > 0.9) p.pena = [x, y]; p.livro.vira = 0; }
  return { ...v, dir: "baixo", ...p };
}

/** Monta um quadro. op: heroi, dir, sobretudo, piscando, passo (null parado, 0..1 andando), resp 0..1, fase 0..1 e vento do cabelo. */
export function pintar(op) {
  const o = { passo: null, resp: 0, fase: 0, vento: 0.7, ...op };
  P = HEROIS[o.heroi] ?? HEROIS.yanjiro;
  usarPaleta(P.paleta); medida(P.corpo, P.altura);
  const c = o.dir === "cima" ? costas(o) : o.dir === "baixo" ? frente(o) : perfil(o);
  c.contorno("linha"); // contorno de fora, escuro
  if (o.dir === "esquerda") for (let y = 0; y < H; y++) c.d.subarray(y * W, y * W + W).reverse();
  return { w: W, h: H, d: c.d };
}

// ---------- quadros prontos (guardados para não redesenhar) ----------
const cache = new Map();
// Os quadros do andar ficam à parte (nunca são descartados) e são preparados antes de precisar (pintor.js)
const andar = new Map();
const opAndar = (q) => ({ passo: q / 12, fase: (q / 6) % 1, vento: 1.3 });
let listaAndar = { de: null, quadros: [] };
export function quadrosDoAndar(heroi, sobretudo, dir) { // os 48, começando pelo lado em que ele está
  const de = `${heroi}|${!!sobretudo}|${dir}`;
  if (listaAndar.de !== de) {
    const lados = [dir, ...["baixo", "direita", "esquerda", "cima"].filter((d) => d !== dir)], quadros = [];
    for (const d of lados) for (let q = 0; q < 12; q++) quadros.push({ chave: `${heroi}|${!!sobretudo}|${d}|p${q}`, op: { heroi, dir: d, sobretudo: !!sobretudo, piscando: false, ...opAndar(q) } });
    listaAndar = { de, quadros };
    const quem = `${heroi}|${!!sobretudo}|`;
    for (const k of andar.keys()) if (andar.size > 150 && !k.startsWith(quem)) andar.delete(k);
  }
  return listaAndar.quadros;
}
export const temAndar = (chave) => andar.has(chave);
export function guardarAndar(chave, desenho) { andar.set(chave, paraCanvas(desenho)); }

function quadro(op, chave) {
  let c = andar.get(chave);
  if (c) return c;
  if (/\|p\d+$/.test(chave)) { guardarAndar(chave, pintar(op)); return andar.get(chave); }
  c = cache.get(chave);
  if (c) { cache.delete(chave); cache.set(chave, c); return c; } // o mais usado fica no fim
  c = paraCanvas(pintar(op));
  cache.set(chave, c);
  if (cache.size > 260) cache.delete(cache.keys().next().value);
  return c;
}

// Quando nada acontece ele só respira de leve. A cada 1 a 2 minutos, parado, faz uma animação sorteada
// (sem repetir até passar por todas). Andar, abrir menu ou batalhar interrompe.
export class Ocioso {
  constructor(sorte = Math.random, heroi = "yanjiro") { this.sorte = sorte; this.heroi = heroi; this.saco = []; this.nome = null; this.parado = 0; this.marcar(); }
  marcar() { this.falta = 60 + this.sorte() * 60; }
  trocar(heroi) { if (heroi !== this.heroi) { this.heroi = heroi; this.saco = []; this.nome = null; this.marcar(); } } // cada um tem as próprias animações
  comecar(nome) { this.nome = nome; this.t = 0; }
  parar() { if (this.nome) { this.nome = null; this.marcar(); } }
  passar(dt, livre) {
    this.parado = livre ? this.parado + dt : 0;
    if (!livre) this.parar();
    if (this.nome) { this.t += dt; if (this.t >= DURACAO[this.nome]) this.parar(); return; }
    this.falta -= dt;
    if (this.falta <= 0 && this.parado > 2.5) {
      if (!this.saco.length) this.saco = HEROIS[this.heroi].animacoes.filter((n) => n !== this.ultima);
      this.ultima = this.saco.splice(Math.floor(this.sorte() * this.saco.length), 1)[0];
      this.comecar(this.ultima);
    }
  }
  forca(sobe = 0.8) { return this.nome ? suave(this.t / sobe) * suave((DURACAO[this.nome] - this.t) / sobe) : 0; }
}

// O que o corpo faz em cada animação de elemento. Nelas ele se vira para a tela.
const SOLTOS = [{ c: [-24, -53.5], p: [-23.4, -42] }, { c: [24, -53.5], p: [23.4, -42] }];
const bracosEm = (A, B, q) => A.map((a, i) => ({ c: entre(a.c, B[i].c, q), p: entre(a.p, B[i].p, q) }));
const espelho = (c, p) => [{ c: [-c[0], c[1]], p: [-p[0], p[1]] }, { c, p }];
const ABERTOS = espelho([27, -56], [34, -47]), ERGUIDOS = espelho([26.4, -54], [29, -66]), FIRMES = espelho([26, -54], [27.4, -43]);
const NO_ROSTO = [{ c: [-21, -57], p: [-6.4, -72] }, SOLTOS[1]];
function poseElemento(nome, t) {
  const D = DURACAO[nome], f = (ini, sobe, fim = D - 1) => suave((t - ini) / sobe) * (1 - suave((t - fim) / 0.8));
  const r = { dir: "baixo", resp: 0.4 + Math.sin(t * 1.6) * 0.3, vento: 1.2 };
  if (nome === "chamas" || nome === "trevas") return null; // só o corpo parado, do lado em que ele estiver
  if (nome === "vento") return { ...r, vento: 0.7 + f(0, 0.8) * 2.4, bracos: bracosEm(SOLTOS, ABERTOS, f(0.2, 0.8)) };
  if (nome === "serpente") return { ...r, vento: 1.4, bracos: bracosEm(SOLTOS, FIRMES, f(0.4, 0.8)) };
  if (nome === "rochas") { const q = f(0.3, 1.8, 8.1); return { ...r, bracos: bracosEm(SOLTOS, ERGUIDOS, q), sorriso: t > 2 && t < 9 }; }
  if (nome === "dragao") return { ...r, vento: 0.7 + f(0.4, 1) * 1.4, bracos: bracosEm(SOLTOS, FIRMES, f(0.4, 1)) };
  if (nome === "urso") return { ...r, vento: 0.7 + f(2.2, 0.4, 6.6) * 1.8, bracos: bracosEm(SOLTOS, FIRMES, f(0.4, 1)) };
  if (nome === "espalha") return { ...r, vento: 1 + f(0.4, 1) * 1.6, bracos: bracosEm(SOLTOS, ABERTOS, f(3.9, 0.5, 7.4) + f(0.3, 1, 3.4) * 0.35) };
  // energia: ela emana, ele põe a mão no rosto e dá alguns passos para a frente; no fim volta para o lugar
  const mao = suave((t - 1.4) / 0.8) * (1 - suave((t - 7) / 0.7)), vai = Math.min(1, Math.max(0, (t - 2.5) / 2)), volta = Math.min(1, Math.max(0, (t - 8) / 1.8));
  const andando = (vai > 0 && vai < 1) || (volta > 0 && volta < 1);
  const e = { ...r, vento: 1.8, desce: (vai - volta) * 24, bracos: mao > 0 ? [{ ...bracosEm(SOLTOS, NO_ROSTO, mao)[0], naFrente: true }, null] : null, piscando: mao > 0.9 && t > 4.9 && t < 6.4 };
  if (andando) e.passo = ((volta > 0 ? 1 - volta : vai) * 1.5) % 1;
  return e;
}

/**
 * Desenha o personagem com os pés na base do tile cujo canto superior esquerdo é (px, py), em pixels da tela.
 * op: heroi (id em herois.js), dir, passo (0..1 do ciclo, ou null parado), t (segundos), piscando, sobretudo, ocioso (Ocioso), chao (letra do terreno)
 */
export function desenharPersonagem(ctx, px, py, { heroi = "yanjiro", dir, passo = null, t, piscando = false, sobretudo = false, ocioso = null, escala = 3, chao = null }) {
  const e = escala, cx = px + 8 * e, base = py + 16 * e - 2;
  const nome = passo === null ? ocioso?.nome : null, f = nome ? ocioso.forca() : 0;
  const op = { heroi, dir, sobretudo, piscando }, quem = `${heroi}|${!!sobretudo}`;
  const pose = nome && ELEMENTOS[nome] ? poseElemento(nome, Math.floor(ocioso.t * 12) / 12) : null;
  let chave, desce = 0;
  if (passo !== null) {
    const q = Math.floor(passo * 12) % 12;
    Object.assign(op, opAndar(q));
    chave = `${quem}|${dir}|p${q}`;
  } else if (nome === "diario") { // ele se vira para a tela e consulta as anotações
    const q = Math.floor(ocioso.t * 12);
    Object.assign(op, { dir: "baixo", fase: (q / 24) % 1, resp: 0.2, ...poseDiario(q / 12) });
    chave = `${quem}|d${q}|${piscando}`;
  } else if (nome === "registro") {
    const q = Math.floor(ocioso.t * 12), r = poseRegistro(q / 12, dir);
    Object.assign(op, { fase: (q / 24) % 1, resp: 0.2 }, r);
    desce = r.desce ?? 0;
    chave = `${quem}|g${q}|${dir}|${piscando}`;
  } else if (pose) {
    const q = Math.floor(ocioso.t * 12);
    Object.assign(op, { fase: (q / 14) % 1 }, pose, { piscando: piscando || !!pose.piscando });
    desce = Math.round(pose.desce ?? 0);
    chave = `${quem}|${nome}${q}|${op.piscando}`;
  } else {
    // respiração: 4 s por ciclo, com o peito; no "fôlego" ele enche bem mais o peito
    const n = 24, ciclo = Math.floor(((t / 4) % 1) * n), sobe = (1 - Math.cos((ciclo / n) * 6.2832)) / 2;
    const fundo = nome === "folego" ? f : 0, vento = nome === "cabelo" ? f : nome ? f * 0.7 : 0;
    const passoResp = fundo ? (1 - Math.cos((ocioso.t / DURACAO.folego) * 2 * 6.2832)) / 2 : 0;
    const resp = Math.round((sobe * 0.75 * (1 - fundo) + passoResp * 2.6 * fundo) * 8) / 8, forte = Math.round((0.7 + vento * 2.4) * 4) / 4;
    const fase = vento > 0 ? (Math.floor(t * 14) % 14) / 14 : ((ciclo / n) * 2) % 1; // com vento forte o cabelo bate mais rápido
    Object.assign(op, { resp, vento: forte, fase, piscando: piscando || (fundo > 0.5 && passoResp > 0.35) });
    chave = `${quem}|${dir}|${op.piscando}|${resp}|${forte}|${fase.toFixed(3)}`;
  }
  const y = Math.round(base) + desce, x = Math.round(cx), larg = HEROIS[heroi].corpo / 0.86;
  const elemento = ELEMENTOS[nome];
  ctx.fillStyle = "rgba(0,0,0,.28)"; // sombra no chão
  for (const [w, h, k] of [[42, 6, -3], [34, 10, -5], [24, 12, -6]]) { const l = Math.round((w * larg) / 2) * 2; ctx.fillRect(x - l / 2, y + k + 1, l, h); }
  elemento?.(ctx, x, y, ocioso.t, f, true, chao);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(quadro(op, chave), x - X0, y - Y0);
  elemento?.(ctx, x, y, ocioso.t, f, false, chao);
}
