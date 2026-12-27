// Beta 4.0 · Parte 12: ANIMAIS REDESENHADOS, de corpo inteiro (vale para as duas visões).
// Cada animal é montado de verdade, em 3D, com cubinhos (o mesmo jeito das flores e dos fósseis): corpo,
// peito e anca, pescoço, cabeça com olhos, focinho, orelhas, chifres, crina, cauda, penas, escamas...
// e as pernas mexem andando (4 quadros), abaixam a cabeça para beber e dobram para deitar.
// - Na primeira pessoa, o animal é desenhado de pé no mundo, virado para onde está indo.
// - Na visão de cima, o mesmo modelo vira um desenho de lado (com a mesma luz), com o dobro de pixels.
// Tudo é montado aos poucos (quando o navegador está folgado); até ficar pronto, aparece o desenho antigo.

import { modelo, tubo, elipsoide } from "./voxels.js";
import { encomendar } from "./oficina.js";

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const hash = (x, y, z) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const TAU = Math.PI * 2;

// ---------- primitivas ----------
// E: elipsoide (centro, raios); C: tubo (caminho de pontos e raio em cada ponto). cor: [r,g,b] ou função (x,y,z).
// pri: quem "ganha" a cor quando duas peças se encostam (olhos e focinho por cima da cabeça, por exemplo).
const E = (c, r, cor, pri = 0) => ({ t: 0, c, r, cor, pri, m: Math.min(...r), bb: [c[0] - r[0], c[0] + r[0], c[1] - r[1], c[1] + r[1], c[2] - r[2], c[2] + r[2]] });
const C = (pts, rs, cor, pri = 0) => {
  const R = Math.max(...rs), bb = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const p of pts) for (let i = 0; i < 3; i++) { bb[i * 2] = Math.min(bb[i * 2], p[i] - R); bb[i * 2 + 1] = Math.max(bb[i * 2 + 1], p[i] + R); }
  return { t: 1, pts, rs, cor, pri, bb };
};
// espelha uma peça para o outro lado do corpo (y → -y)
const lado = (p) => (p.t === 0 ? E([p.c[0], -p.c[1], p.c[2]], p.r, p.cor, p.pri) : C(p.pts.map(([x, y, z]) => [x, -y, z]), p.rs, p.cor, p.pri));
const par = (p) => [p, lado(p)];

function montar(pecas, s, zMin = -0.2) { // zMin: nada abaixo do chão (os voadores mandam -Infinity)
  pecas = pecas.flat(4).filter(Boolean);
  const bb = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const p of pecas) for (let i = 0; i < 6; i++) bb[i] = i % 2 ? Math.max(bb[i], p.bb[i]) : Math.min(bb[i], p.bb[i]);
  const m = s;
  return modelo(s, bb[0] - m, bb[1] + m, bb[2] - m, bb[3] + m, Math.max(zMin, bb[4] - m), bb[5] + m, (x, y, z) => {
    let melhor = null, bd = 0, bp = -1;
    for (const p of pecas) {
      const b = p.bb;
      if (x < b[0] || x > b[1] || y < b[2] || y > b[3] || z < b[4] || z > b[5]) continue;
      const d = p.t === 0 ? elipsoide(x, y, z, p.c[0], p.c[1], p.c[2], p.r[0], p.r[1], p.r[2]) * p.m : tubo(x, y, z, p.pts, p.rs);
      if (d >= 0) continue;
      if (p.pri > bp || (p.pri === bp && d < bd)) { melhor = p; bd = d; bp = p.pri; }
    }
    if (!melhor) return null;
    return typeof melhor.cor === "function" ? melhor.cor(x, y, z) : melhor.cor;
  });
}

// ---------- ajudantes ----------
// pelo com barriga mais clara, costas mais escuras e um granulado de pelo
function pelo(base, barriga, zMeio, faixa, costas = null) {
  const B = rgb(base), Ba = rgb(barriga), Co = costas ? rgb(costas) : esc(B, 0.82);
  return (x, y, z) => {
    const g = 0.93 + 0.14 * hash(Math.floor(x * 48), Math.floor(y * 48), Math.floor(z * 64));
    let c = z < zMeio - faixa ? Ba : z > zMeio + faixa * 1.3 ? Co : B;
    if (Math.abs(z - (zMeio - faixa)) < 0.025) c = mix(B, Ba, 0.5);
    return esc(c, g);
  };
}
const OLHO = rgb("#0c0806"), BRILHO = rgb("#f8f8f0");
// olho com brilhinho, dos dois lados da cabeça
function olhos(cx, cy, cz, r) {
  return [par(E([cx, cy, cz], [r, r * 0.7, r], OLHO, 3)), par(E([cx + r * 0.35, cy + r * 0.3, cz + r * 0.45], [r * 0.38, r * 0.38, r * 0.38], BRILHO, 4))];
}
// perna com joelho: do quadril até o pé. fase (0..1) ou null (parado); passo: quanto o pé vai pra frente e pra trás
function perna(quadril, comp, fase, passo, ergue, r0, r1, cor, casco, dobra = -1, rCasco = null) {
  const [hx, hy, hz] = quadril;
  let fx = hx, fz = 0;
  if (fase != null) {
    const a = fase * TAU;
    fx = hx + Math.sin(a) * passo;
    fz = Math.max(0, Math.cos(a)) * ergue;
  }
  const mx = (hx + fx) / 2 + dobra * (0.06 * comp + fz * 0.5), mz = (hz + fz) / 2 + fz * 0.3;
  const pecas = [C([[hx, hy, hz], [mx, hy, mz], [fx, hy, fz + (rCasco || r1)]], [r0, (r0 + r1) / 2, r1], cor)];
  if (casco) pecas.push(C([[fx - 0.005, hy, fz + (rCasco || r1)], [fx + 0.01, hy, fz + 0.012]], [rCasco || r1 * 1.15, (rCasco || r1) * 1.2], casco, 1));
  return pecas;
}
// perna dobrada por baixo do corpo (deitado)
function pernaDeitada(quadril, comp, r0, r1, cor, casco, frente) {
  const [hx, hy, hz] = quadril, d = frente ? 1 : -1;
  return [C([[hx, hy, hz], [hx + d * comp * 0.35, hy, r1 + 0.01], [hx + d * comp * 0.05, hy * 1.1, r1 + 0.005]], [r0, (r0 + r1) / 2, r1], cor),
    casco && C([[hx + d * comp * 0.05, hy * 1.1, r1], [hx + d * comp * 0.12, hy * 1.1, r1]], [r1 * 1.1, r1 * 1.1], casco, 1)];
}

// ---------- quadrúpedes (cavalo, camelo, cervo, alce) ----------
// o: medidas e cores. pose: { f: fase das pernas (ou null), baixa: cabeça baixa (bebendo), deitado }
function quadrupede(o, pose) {
  const { L, ry, rz } = o.corpo, deitado = pose.deitado;
  const zc = deitado ? rz * 1.05 : o.pernas + rz * 0.85;
  const cor = pelo(o.base, o.barriga, zc, rz * 0.45, o.costas);
  const pecas = [];
  // corpo: barril, peito e anca
  pecas.push(E([0, 0, zc], [L / 2, ry, rz], cor));
  pecas.push(E([L * 0.3, 0, zc + rz * 0.08], [L * 0.24, ry * 1.02, rz * 1.06], cor));
  pecas.push(E([-L * 0.3, 0, zc + rz * 0.05], [L * 0.24, ry * 1.04, rz * 1.02], cor));
  if (o.extrasCorpo) pecas.push(o.extrasCorpo(zc, cor));
  // pernas (pares diagonais andam juntos)
  const pf = pose.f, hzF = zc - rz * 0.35, hzT = zc - rz * 0.3;
  const fases = pf == null ? [null, null, null, null] : [pf, (pf + 0.5) % 1, (pf + 0.5) % 1, pf];
  const corPerna = o.corPerna ? rgb(o.corPerna) : cor, casco = rgb(o.casco);
  const quadris = [[L * 0.34, ry * 0.55, hzF, true], [L * 0.34, -ry * 0.55, hzF, true], [-L * 0.34, ry * 0.55, hzT, false], [-L * 0.34, -ry * 0.55, hzT, false]];
  quadris.forEach(([x, y, z, frente], i) => {
    if (deitado) pecas.push(pernaDeitada([x, y, zc - rz * 0.3], o.pernas, o.rPerna[0], o.rPerna[1], corPerna, casco, frente));
    else {
      pecas.push(perna([x, y, z], o.pernas, fases[i], o.passo, o.pernas * 0.22, o.rPerna[0] * (frente ? 1 : 1.15), o.rPerna[1], corPerna, casco, frente ? -0.6 : -1.2));
      // coxa / ombro grossos em cima da perna
      pecas.push(E([x + (frente ? 0.02 : -0.02), y * 1.05, z + 0.02], [o.rPerna[0] * 1.9, o.rPerna[0] * 1.3, rz * 0.62], cor));
    }
  });
  // pescoço e cabeça
  const ang = (pose.baixa ? o.pescoco.angBaixa : o.pescoco.ang + (pose.uiva ? 28 : 0)) * Math.PI / 180; // uiva: cabeça pra cima
  const n0 = [L * 0.42, 0, zc + rz * 0.45];
  const pts = o.pescoco.curva ? o.pescoco.curva(n0, pose.baixa) : [n0, [n0[0] + Math.cos(ang) * o.pescoco.len, 0, n0[2] + Math.sin(ang) * o.pescoco.len]];
  const nf = pts[pts.length - 1];
  pecas.push(C(pts, o.pescoco.r.length === pts.length ? o.pescoco.r : pts.map((_, i) => o.pescoco.r[0] + (o.pescoco.r[1] - o.pescoco.r[0]) * (i / (pts.length - 1))), cor));
  const ca = ((pose.baixa ? o.cabeca.angBaixa : o.cabeca.ang + (pose.uiva ? 60 : 0)) * Math.PI) / 180;
  const h0 = [nf[0] - Math.cos(ca) * o.cabeca.r0 * 0.4, 0, nf[2] + o.cabeca.r0 * 0.3];
  const h1 = [h0[0] + Math.cos(ca) * o.cabeca.len, 0, h0[2] + Math.sin(ca) * o.cabeca.len];
  const corCab = o.corCabeca ? o.corCabeca : cor;
  pecas.push(C([h0, [h0[0] + (h1[0] - h0[0]) * 0.55, 0, h0[2] + (h1[2] - h0[2]) * 0.55], h1], [o.cabeca.r0, o.cabeca.r0 * 0.82, o.cabeca.r1], corCab));
  // focinho mais escuro e narinas
  const fo = rgb(o.focinho);
  pecas.push(E([h1[0], 0, h1[2]], [o.cabeca.r1 * 1.08, o.cabeca.r1 * 1.05, o.cabeca.r1 * 1.0], fo, 1));
  pecas.push(par(E([h1[0] + o.cabeca.r1 * 0.75, o.cabeca.r1 * 0.45, h1[2] + o.cabeca.r1 * 0.2], [o.cabeca.r1 * 0.25, o.cabeca.r1 * 0.22, o.cabeca.r1 * 0.25], OLHO, 2)));
  // olhos (um pouco atrás e acima)
  const ox = h0[0] + (h1[0] - h0[0]) * 0.18, oz = h0[2] + (h1[2] - h0[2]) * 0.18 + o.cabeca.r0 * 0.35;
  pecas.push(olhos(ox, o.cabeca.r0 * 0.78, oz, o.cabeca.r0 * 0.24));
  // orelhas
  const or = o.orelhas;
  pecas.push(par(C([[h0[0] - 0.01, or.abre * 0.6, h0[2] + o.cabeca.r0 * 0.6], [h0[0] - or.len * 0.35, or.abre, h0[2] + o.cabeca.r0 * 0.6 + or.len]], [or.r, or.r * 0.35], or.cor ? rgb(or.cor) : cor)));
  if (o.extrasCabeca) pecas.push(o.extrasCabeca(h0, h1, cor, pose));
  if (o.crina) pecas.push(o.crina(pts, h0, cor, pose));
  // cauda (balança andando)
  if (o.cauda) pecas.push(o.cauda(L, zc, rz, pose));
  return montar(pecas, o.s);
}

const ESPECIES = {
  cavalo: {
    s: 1 / 32, base: "#a8642a", barriga: "#c8844a", costas: "#8a4e1e", corPerna: "#8a5022", casco: "#2a1a10", focinho: "#4a2a16",
    corpo: { L: 1.0, ry: 0.2, rz: 0.24 }, pernas: 0.74, rPerna: [0.05, 0.035], passo: 0.2,
    pescoco: { len: 0.46, ang: 58, angBaixa: -38, r: [0.12, 0.08] }, cabeca: { len: 0.36, ang: -55, angBaixa: -85, r0: 0.085, r1: 0.06 },
    orelhas: { len: 0.08, r: 0.025, abre: 0.05 },
    // crina escura ao longo do pescoço e topete
    crina: (pts, h0) => {
      const M = rgb("#2a1a10"), cor = (x, y, z) => esc(M, 0.85 + 0.3 * hash(Math.floor(x * 60), 1, Math.floor(z * 60)));
      return [C(pts.map(([x, y, z], i) => [x - 0.045 - i * 0.01, 0, z + 0.075]), [0.045, 0.035], cor, 1), C([[h0[0] + 0.02, 0, h0[2] + 0.07], [h0[0] + 0.08, 0, h0[2] + 0.02]], [0.03, 0.015], cor, 1)];
    },
    // meias escuras nas canelas e mancha branca na testa
    extrasCabeca: (h0, h1) => [E([h0[0] + (h1[0] - h0[0]) * 0.35, 0, h0[2] + (h1[2] - h0[2]) * 0.35 + 0.04], [0.04, 0.03, 0.035], rgb("#f0e8d8"), 2)],
    cauda: (L, zc, rz, pose) => {
      const bal = pose.f != null ? Math.sin(pose.f * TAU) * 0.05 : 0, M = rgb("#2a1a10");
      return C([[-L * 0.5, 0, zc + rz * 0.5], [-L * 0.6, bal * 0.5, zc + rz * 0.2], [-L * 0.62, bal, zc - rz * 1.2], [-L * 0.6, bal * 1.3, zc - rz * 2.2]], [0.05, 0.065, 0.06, 0.03],
        (x, y, z) => esc(M, 0.8 + 0.4 * hash(Math.floor(y * 80), 3, Math.floor(z * 50))), 1);
    },
  },
  camelo: {
    s: 1 / 32, base: "#c89a5a", barriga: "#dcb47a", costas: "#b0844a", corPerna: "#c09050", casco: "#7a5428", focinho: "#8a6438",
    corpo: { L: 1.05, ry: 0.22, rz: 0.25 }, pernas: 0.95, rPerna: [0.05, 0.035], passo: 0.18,
    pescoco: { len: 0.6, ang: 0, angBaixa: 0, r: [0.1, 0.08, 0.075, 0.07],
      curva: (n0, baixa) => baixa ? [n0, [n0[0] + 0.25, 0, n0[2] - 0.2], [n0[0] + 0.45, 0, n0[2] - 0.55], [n0[0] + 0.5, 0, n0[2] - 0.9]]
        : [n0, [n0[0] + 0.26, 0, n0[2] - 0.16], [n0[0] + 0.42, 0, n0[2] + 0.12], [n0[0] + 0.46, 0, n0[2] + 0.42]] },
    cabeca: { len: 0.3, ang: -12, angBaixa: -70, r0: 0.08, r1: 0.055 }, orelhas: { len: 0.05, r: 0.022, abre: 0.05 },
    // a corcova e os calos dos joelhos
    extrasCorpo: (zc, cor) => [E([-0.04, 0, zc + 0.3], [0.26, 0.16, 0.22], cor), E([-0.02, 0, zc + 0.45], [0.14, 0.1, 0.1], (x, y, z) => esc(rgb("#b0844a"), 0.9 + 0.2 * hash(Math.floor(x * 50), 2, Math.floor(z * 50))))],
    cauda: (L, zc, rz, pose) => C([[-L * 0.5, 0, zc + rz * 0.3], [-L * 0.56, (pose.f != null ? Math.sin(pose.f * TAU) * 0.04 : 0), zc - rz * 0.9]], [0.03, 0.04], rgb("#7a5428"), 1),
  },
  cervo: {
    s: 1 / 32, base: "#a86a34", barriga: "#f0e0c0", costas: "#8a5428", corPerna: "#9a6030", casco: "#2a1a10", focinho: "#2a1a10",
    corpo: { L: 0.8, ry: 0.15, rz: 0.18 }, pernas: 0.62, rPerna: [0.035, 0.022], passo: 0.16,
    pescoco: { len: 0.34, ang: 62, angBaixa: -45, r: [0.08, 0.055] }, cabeca: { len: 0.24, ang: -30, angBaixa: -80, r0: 0.065, r1: 0.04 },
    orelhas: { len: 0.11, r: 0.03, abre: 0.09 },
    // galhada: dois chifres com pontas, e o "babador" branco do pescoço
    extrasCabeca: (h0, h1, cor, pose) => {
      const OS = rgb("#d8c8a0"), x = h0[0] - 0.01, z = h0[2] + 0.06, b = pose.baixa ? -0.05 : 0;
      const ch = (s) => [
        C([[x, s * 0.04, z], [x - 0.04, s * 0.1, z + 0.12], [x - 0.02, s * 0.14, z + 0.26 + b], [x + 0.04, s * 0.12, z + 0.36 + b]], [0.018, 0.016, 0.013, 0.008], OS, 1),
        C([[x - 0.035, s * 0.1, z + 0.12], [x + 0.05, s * 0.12, z + 0.2]], [0.012, 0.006], OS, 1),
        C([[x - 0.02, s * 0.14, z + 0.26 + b], [x - 0.08, s * 0.18, z + 0.33 + b]], [0.011, 0.006], OS, 1),
      ];
      return [ch(1), ch(-1), E([h0[0] - 0.02, 0, h0[2] - 0.08], [0.05, 0.05, 0.05], rgb("#f0e8d8"), 1)];
    },
    // rabinho branco embaixo
    cauda: (L, zc, rz) => [C([[-L * 0.5, 0, zc + rz * 0.4], [-L * 0.56, 0, zc + rz * 0.1]], [0.035, 0.03], rgb("#8a5428"), 1), E([-L * 0.5, 0, zc + rz * 0.1], [0.04, 0.06, 0.07], rgb("#f4ece0"), 0)],
  },
  alce: {
    s: 1 / 32, base: "#4a3220", barriga: "#5a4030", costas: "#3a2416", corPerna: "#8a7a66", casco: "#1a120a", focinho: "#3a2618",
    corpo: { L: 1.15, ry: 0.25, rz: 0.3 }, pernas: 0.86, rPerna: [0.055, 0.035], passo: 0.2,
    pescoco: { len: 0.32, ang: 30, angBaixa: -45, r: [0.16, 0.12] }, cabeca: { len: 0.42, ang: -40, angBaixa: -80, r0: 0.1, r1: 0.085 },
    orelhas: { len: 0.1, r: 0.03, abre: 0.1 },
    // corcunda no ombro
    extrasCorpo: (zc, cor) => [E([0.32, 0, zc + 0.24], [0.26, 0.18, 0.16], cor)],
    // focinho grandão caído, "sino" pendurado embaixo e a galhada larga em forma de pá
    extrasCabeca: (h0, h1, cor, pose) => {
      const OS = rgb("#cbb48e"), z = h0[2] + 0.08, x = h0[0] - 0.02, b = pose.baixa ? -0.04 : 0;
      const pa = (s) => {
        const pe = [
          C([[x, s * 0.06, z], [x - 0.02, s * 0.2, z + 0.06]], [0.03, 0.025], OS, 1),
          E([x - 0.04, s * 0.36, z + 0.14 + b], [0.15, 0.16, 0.03], (X, Y, Z) => esc(OS, 0.9 + 0.2 * hash(Math.floor(X * 40), Math.floor(Y * 40), 7)), 1),
        ];
        for (let k = 0; k < 5; k++) { const a = -0.6 + k * 0.35; pe.push(C([[x - 0.04 + Math.cos(a) * 0.12, s * (0.36 + Math.sin(a + 1.6) * 0.12), z + 0.15 + b], [x - 0.04 + Math.cos(a) * 0.2, s * (0.4 + Math.sin(a + 1.6) * 0.2), z + 0.22 + b]], [0.022, 0.01], OS, 1)); }
        return pe;
      };
      return [pa(1), pa(-1), E([h1[0] + 0.01, 0, h1[2] - 0.01], [0.11, 0.1, 0.1], rgb("#3a2618"), 1),
        C([[h0[0] - 0.05, 0, h0[2] - 0.08], [h0[0] - 0.04, 0, h0[2] - 0.26]], [0.035, 0.025], rgb("#3a2416"), 1)];
    },
    cauda: (L, zc, rz) => C([[-L * 0.5, 0, zc + rz * 0.4], [-L * 0.54, 0, zc + rz * 0.05]], [0.035, 0.025], rgb("#3a2416"), 1),
  },
};

// ---------- aves grandes (avestruz, ema) ----------
function ave(o, pose) {
  const pf = pose.f, deitado = pose.deitado;
  const zc = deitado ? o.corpo[2] * 1.1 : o.pernas + o.corpo[2] * 0.6;
  const bob = pf != null ? Math.abs(Math.sin(pf * TAU)) * 0.02 : 0;
  const z = zc + bob;
  const penas = (x, y, zz) => {
    const g = 0.85 + 0.3 * hash(Math.floor(x * 40), Math.floor(y * 40), Math.floor(zz * 60));
    return esc(rgb(o.penas), g);
  };
  const pecas = [E([0, 0, z], o.corpo, penas), E([-o.corpo[0] * 0.75, 0, z + o.corpo[2] * 0.25], [o.corpo[0] * 0.45, o.corpo[1] * 0.7, o.corpo[2] * 0.6], o.cauda ? rgb(o.cauda) : penas)];
  if (o.asas) pecas.push(par(E([-0.04, o.corpo[1] * 0.85, z + 0.02], [o.corpo[0] * 0.65, 0.05, o.corpo[2] * 0.55], rgb(o.asas), 1)));
  // pernas compridas (coxa grossa, canela fina e dedos)
  const fases = pf == null ? [null, null] : [pf, (pf + 0.5) % 1];
  [1, -1].forEach((s, i) => {
    const hip = [0.02, s * o.corpo[1] * 0.45, z - o.corpo[2] * 0.5];
    if (deitado) { pecas.push(C([hip, [0.15, s * o.corpo[1] * 0.5, 0.05], [0.22, s * o.corpo[1] * 0.5, 0.03]], [0.05, 0.03, 0.02], rgb(o.corPerna))); return; }
    const f = fases[i], a = f != null ? f * TAU : 0;
    const fx = f != null ? Math.sin(a) * o.passo : 0, fz = f != null ? Math.max(0, Math.cos(a)) * 0.15 : 0;
    const joelho = [hip[0] - 0.02 + fx * 0.3, hip[1], hip[2] * 0.62 + fz * 0.5];
    const pe = [fx, hip[1], fz + 0.03];
    pecas.push(C([hip, joelho], [o.coxa, o.coxa * 0.55], rgb(o.corCoxa || o.corPerna)), C([joelho, pe], [o.coxa * 0.45, o.coxa * 0.35], rgb(o.corPerna)));
    pecas.push(C([[pe[0] - 0.02, pe[1], fz + 0.02], [pe[0] + 0.12, pe[1], fz + 0.015]], [0.03, 0.02], rgb(o.corPerna), 1));
  });
  // pescoço comprido, cabeça pequena, bico e olho grande
  const n0 = [o.corpo[0] * 0.7, 0, z + o.corpo[2] * 0.35];
  const topo = pose.baixa ? [n0[0] + 0.45, 0, 0.12] : [n0[0] + 0.12, 0, z + o.pescoco];
  const meio = pose.baixa ? [n0[0] + 0.3, 0, z * 0.6] : [n0[0] + 0.02, 0, (n0[2] + topo[2]) / 2];
  const corPesc = (x, y, zz) => esc(rgb(o.corPescoco), 0.88 + 0.22 * hash(Math.floor(x * 50), Math.floor(y * 50), Math.floor(zz * 50)));
  pecas.push(C([n0, meio, topo], [o.rPescoco * 1.6, o.rPescoco, o.rPescoco * 0.9], corPesc));
  pecas.push(E([topo[0] + 0.02, 0, topo[2] + 0.03], [0.07, 0.05, 0.05], corPesc));
  pecas.push(C([[topo[0] + 0.06, 0, topo[2] + 0.025], [topo[0] + 0.15, 0, topo[2] + (pose.baixa ? -0.02 : 0.005)]], [0.025, 0.012], rgb(o.bico), 1));
  pecas.push(olhos(topo[0] + 0.035, 0.04, topo[2] + 0.045, 0.02));
  return montar(pecas, o.s);
}
const AVES = {
  avestruz: { s: 1 / 32, corpo: [0.36, 0.26, 0.24], pernas: 1.0, passo: 0.26, coxa: 0.07, penas: "#2a2420", cauda: "#f0ece0", asas: "#f4f0e4",
    corPerna: "#d89a8a", corCoxa: "#c88a7a", pescoco: 0.9, rPescoco: 0.032, corPescoco: "#c8a8a0", bico: "#e8b070" },
  ema: { s: 1 / 32, corpo: [0.3, 0.22, 0.22], pernas: 0.78, passo: 0.22, coxa: 0.06, penas: "#8a7e6a", cauda: null, asas: null,
    corPerna: "#9a8a6a", corCoxa: "#8a7e6a", pescoco: 0.6, rPescoco: 0.04, corPescoco: "#a89a84", bico: "#d8a860" },
};

// ---------- bichos pequenos ----------
const PEQUENOS = {
  coelho(pose) {
    const pf = pose.f, salto = pf != null ? Math.max(0, Math.sin(pf * TAU)) : 0, estica = salto * 0.4;
    const cor = pelo("#a88f72", "#dccbb2", 0.13, 0.04);
    return montar([
      E([-0.02, 0, 0.13], [0.13 + estica * 0.04, 0.085, 0.1 - estica * 0.015], cor),
      E([-0.08, 0, 0.11], [0.08, 0.09, 0.09], cor),
      E([0.1, 0, 0.2 - estica * 0.03], [0.065, 0.055, 0.06], cor),
      E([0.155, 0, 0.19 - estica * 0.03], [0.025, 0.025, 0.022], rgb("#e89aa0"), 2),
      olhos(0.12, 0.045, 0.215 - estica * 0.03, 0.016),
      // orelhas compridas, rosadas por dentro
      par(C([[0.08, 0.025, 0.25], [0.04, 0.045, 0.33], [0.01, 0.05, 0.4]], [0.022, 0.024, 0.014], (x, y, z) => (Math.abs(y) < 0.042 && x > 0.035 ? rgb("#e8b0b0") : cor(x, y, 0.2)))),
      E([-0.16, 0, 0.16], [0.035, 0.035, 0.035], rgb("#ffffff"), 1), // rabinho de algodão
      // patas: as de trás grandes (o pulo), as da frente curtinhas
      par(C([[-0.07, 0.06, 0.08], [-0.03 - estica * 0.1, 0.065, 0.015 + salto * 0.02], [0.04 - estica * 0.12, 0.065, 0.01]], [0.03, 0.022, 0.018], cor)),
      par(C([[0.06, 0.04, 0.08], [0.08 + estica * 0.08, 0.04, 0.012]], [0.018, 0.014], cor)),
    ], 1 / 64);
  },
  esquilo(pose) {
    const pf = pose.f, b = pf != null ? Math.sin(pf * TAU) : 0;
    const cor = pelo("#b8662a", "#f0d2a0", 0.08, 0.025, "#9a5220");
    const rabo = (x, y, z) => esc(rgb(z > 0.24 ? "#d98a44" : "#b8662a"), 0.85 + 0.3 * hash(Math.floor(x * 90), Math.floor(y * 90), Math.floor(z * 90)));
    return montar([
      E([0, 0, 0.08], [0.08, 0.045, 0.055], cor),
      E([0.075, 0, 0.12], [0.045, 0.038, 0.04], cor),
      E([0.115, 0, 0.115], [0.016, 0.016, 0.014], OLHO, 2),
      olhos(0.088, 0.03, 0.135, 0.011),
      par(C([[0.065, 0.02, 0.155], [0.06, 0.025, 0.185]], [0.012, 0.005], rgb("#9a5220"))),
      // rabo grande e peludo, em S para cima
      C([[-0.07, 0, 0.07], [-0.13, 0, 0.12], [-0.12, 0, 0.22], [-0.07, 0, 0.27], [-0.09, 0, 0.3]], [0.03, 0.05, 0.055, 0.05, 0.035], rabo),
      par(C([[0.04, 0.03, 0.06], [0.06 + b * 0.02, 0.032, 0.008]], [0.013, 0.01], cor)),
      par(C([[-0.04, 0.035, 0.06], [-0.02 - b * 0.02, 0.04, 0.008], [0.01 - b * 0.02, 0.04, 0.006]], [0.02, 0.012, 0.01], cor)),
    ], 1 / 64);
  },
  lagarto(pose) {
    const pf = pose.f, a = pf != null ? pf * TAU : 0, on = pf != null ? Math.sin(a) * 0.03 : 0;
    const cor = (x, y, z) => {
      const pinta = hash(Math.floor(x * 70), Math.floor(y * 70), 5) < 0.12;
      return esc(pinta ? rgb("#e6cc6a") : z < 0.03 ? rgb("#d8c088") : rgb("#c9a040"), 0.9 + 0.2 * hash(Math.floor(x * 120), Math.floor(y * 120), Math.floor(z * 120)));
    };
    const perna = (x, s, f) => { const g = pf != null ? Math.sin((f ? a : a + Math.PI)) * 0.03 : 0; return C([[x, s * 0.03, 0.035], [x + g, s * 0.07, 0.025], [x + g + 0.02, s * 0.08, 0.006]], [0.012, 0.01, 0.008], cor); };
    return montar([
      C([[0.2, on * 0.3, 0.04], [0.08, 0, 0.04], [-0.06, -on * 0.5, 0.035], [-0.18, on, 0.025], [-0.32, -on * 1.5, 0.012]], [0.03, 0.04, 0.035, 0.02, 0.006], cor),
      E([0.22, on * 0.3, 0.045], [0.045, 0.028, 0.022], cor),
      olhos(0.23, 0.02, 0.055, 0.008),
      perna(0.08, 1, true), perna(0.08, -1, false), perna(-0.06, 1, false), perna(-0.06, -1, true),
    ], 1 / 64);
  },
  pinguim(pose) {
    const pf = pose.f, gi = pf != null ? Math.sin(pf * TAU) : 0;
    const corpo = (x, y, z) => (x > 0.03 && z < 0.46 ? esc(rgb("#f4f6fa"), 0.95 + 0.08 * hash(Math.floor(y * 80), Math.floor(z * 80), 3)) : esc(rgb("#2a3040"), 0.9 + 0.15 * hash(Math.floor(y * 80), Math.floor(z * 80), 4)));
    return montar([
      E([0, gi * 0.015, 0.27], [0.15, 0.14, 0.26], corpo),
      E([0.02, gi * 0.02, 0.54], [0.1, 0.095, 0.1], (x, y, z) => (Math.abs(y) > 0.06 && z < 0.55 && x > 0.0 ? rgb("#f0a020") : rgb("#1e2430"))),
      C([[0.1, gi * 0.02, 0.56], [0.18, gi * 0.02, 0.545]], [0.022, 0.008], rgb("#f0a020"), 1),
      olhos(0.075, 0.06, 0.58, 0.013),
      par(C([[0.0, 0.14, 0.42], [-0.02, 0.18 + (gi > 0 ? gi * 0.03 : 0), 0.24], [-0.01, 0.17, 0.14]], [0.03, 0.025, 0.012], rgb("#1e2430"), 1)),
      C([[0.04, 0.06, 0.012], [0.1 + (gi > 0 ? 0.02 : 0), 0.07, 0.01]], [0.02, 0.022], rgb("#f0a020"), 1),
      C([[0.04, -0.06, 0.012], [0.1 + (gi < 0 ? 0.02 : 0), -0.07, 0.01]], [0.02, 0.022], rgb("#f0a020"), 1),
    ], 1 / 64);
  },
  pato() {
    const corpo = (x, y, z) => (x > 0.08 ? rgb("#8a4a2a") : esc(rgb("#b8a888"), 0.9 + 0.2 * hash(Math.floor(x * 90), Math.floor(y * 90), 2)));
    return montar([
      E([0, 0, 0.1], [0.17, 0.1, 0.085], corpo),
      C([[-0.12, 0, 0.12], [-0.2, 0, 0.17]], [0.05, 0.015], rgb("#3a3a3a")),
      par(E([-0.02, 0.08, 0.13], [0.11, 0.03, 0.05], rgb("#9a8a6a"), 1)),
      C([[0.12, 0, 0.14], [0.14, 0, 0.22]], [0.04, 0.035], rgb("#efe6d0")),
      E([0.15, 0, 0.26], [0.06, 0.05, 0.05], (x, y, z) => esc(rgb("#2a7a3a"), 0.85 + 0.35 * hash(Math.floor(x * 80), Math.floor(y * 80), Math.floor(z * 80))), 1),
      C([[0.19, 0, 0.255], [0.26, 0, 0.245]], [0.022, 0.016], rgb("#f0b020"), 2),
      olhos(0.17, 0.04, 0.275, 0.011),
    ], 1 / 64);
  },
  passarinhoChao(pose) {
    const pf = pose.f, pulo = pf != null ? Math.max(0, Math.sin(pf * TAU)) * 0.03 : 0;
    const corpo = (x, y, z) => (x > 0.01 && z < 0.08 + pulo ? rgb("#d8b080") : esc(rgb("#8a5a2a"), 0.85 + 0.3 * hash(Math.floor(x * 120), Math.floor(y * 120), Math.floor(z * 120))));
    return montar([
      E([0, 0, 0.075 + pulo], [0.05, 0.035, 0.038], corpo),
      E([0.045, 0, 0.11 + pulo], [0.03, 0.027, 0.028], corpo),
      C([[0.07, 0, 0.11 + pulo], [0.095, 0, 0.105 + pulo]], [0.009, 0.003], rgb("#e0a020"), 1),
      olhos(0.055, 0.02, 0.12 + pulo, 0.006),
      C([[-0.04, 0, 0.085 + pulo], [-0.1, 0, 0.1 + pulo]], [0.015, 0.008], rgb("#2a1a10")),
      par(C([[0.0, 0.015, 0.045 + pulo], [0.005, 0.015, 0.003]], [0.004, 0.004], rgb("#2a1a10"), 1)),
    ], 1 / 96);
  },
  picapau() {
    const corpo = (x, y, z) => (x > 0.02 && z < 0.22 ? rgb("#f4f4f0") : (Math.floor(z * 40) % 2 && Math.abs(y) > 0.02 ? rgb("#f4f4f0") : rgb("#141414")));
    return montar([
      C([[-0.02, 0, 0.06], [0.01, 0, 0.22]], [0.045, 0.045], corpo),
      E([0.025, 0, 0.27], [0.04, 0.035, 0.04], rgb("#141414")),
      E([0.0, 0, 0.3], [0.035, 0.022, 0.03], rgb("#d8342c"), 1),
      par(E([0.04, 0.03, 0.26], [0.02, 0.008, 0.012], rgb("#f4f4f0"), 2)),
      C([[0.06, 0, 0.27], [0.12, 0, 0.265]], [0.01, 0.004], rgb("#e0b040"), 2),
      olhos(0.045, 0.028, 0.28, 0.007),
      C([[-0.04, 0, 0.06], [-0.07, 0, -0.02]], [0.02, 0.012], rgb("#2a2a2a")),
    ], 1 / 96);
  },
  cobra(pose) {
    const pf = pose.f ?? 0;
    const cor = (x, y, z) => {
      const a = Math.atan2(y, x), r = Math.hypot(x, y);
      const faixa = Math.sin((a * 3 + r * 40) + z * 30) > 0.55;
      return esc(faixa ? rgb("#8aa83a") : z < 0.02 ? rgb("#c8d080") : rgb("#5a7a2a"), 0.9 + 0.2 * hash(Math.floor(x * 120), Math.floor(y * 120), Math.floor(z * 120)));
    };
    const pts = [], rs = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18, a = t * TAU * 1.35, r = 0.15 - t * 0.08; pts.push([Math.cos(a) * r, Math.sin(a) * r, 0.025 + t * 0.03]); rs.push(0.022 + t * 0.008); }
    const ult = pts[pts.length - 1], bal = Math.sin(pf * TAU) * 0.02;
    pts.push([ult[0] + 0.02, ult[1], 0.12], [ult[0] + 0.07 + bal, ult[1], 0.2], [ult[0] + 0.12 + bal, ult[1], 0.215]); rs.push(0.03, 0.028, 0.024);
    const cab = pts[pts.length - 1];
    return montar([C(pts, rs, cor), E([cab[0] + 0.03, cab[1], cab[2] + 0.005], [0.045, 0.032, 0.022], cor), olhos(cab[0] + 0.045, cab[1] + 0.022, cab[2] + 0.015, 0.007),
      C([[cab[0] + 0.07, cab[1], cab[2]], [cab[0] + 0.1, cab[1], cab[2] - 0.005]], [0.003, 0.003], rgb("#d8342c"), 2)], 1 / 64);
  },
  grazius(pose, v) {
    const [g, G] = CORES_GRAZIUS[v || 0].map(rgb), pf = pose.f, a = pf != null ? pf * TAU : 0, on = pf != null ? Math.sin(a) * 0.04 : 0;
    // pele de "contas": faixas claras e escuras, com bolinhas
    const cor = (x, y, z) => {
      const banda = Math.sin(x * 26 + Math.sin(y * 30) * 0.6) > 0.1, conta = hash(Math.floor(x * 70), Math.floor(y * 70), Math.floor(z * 70));
      return esc(banda ? g : G, (conta < 0.5 ? 0.88 : 1.06) * (z < 0.04 ? 0.85 : 1));
    };
    const perna = (x, s, f) => { const q = pf != null ? Math.sin(f ? a : a + Math.PI) * 0.05 : 0; return C([[x, s * 0.06, 0.07], [x + q, s * 0.13, 0.04], [x + q + 0.03, s * 0.14, 0.012]], [0.03, 0.024, 0.018], cor); };
    return montar([
      C([[0.28, on * 0.3, 0.08], [0.12, 0, 0.09], [-0.08, -on * 0.5, 0.085], [-0.28, on, 0.06], [-0.48, -on * 1.4, 0.03]], [0.06, 0.085, 0.08, 0.05, 0.018], cor),
      E([0.32, on * 0.3, 0.085], [0.075, 0.06, 0.05], cor),
      olhos(0.34, 0.045, 0.105, 0.012),
      C([[0.39, on * 0.3, 0.075], [0.43, on * 0.3, 0.07]], [0.005, 0.004], rgb("#2a1210"), 2),
      perna(0.14, 1, true), perna(0.14, -1, false), perna(-0.12, 1, false), perna(-0.12, -1, true),
    ], 1 / 48);
  },
  peixe() {
    const cor = (x, y, z) => esc(z > 0.0 ? rgb("#5a8ab8") : rgb("#d8e4ec"), 0.9 + 0.25 * hash(Math.floor(x * 90), Math.floor(y * 90), Math.floor(z * 90)));
    return montar([E([0, 0, 0], [0.13, 0.035, 0.055], cor), C([[-0.12, 0, 0], [-0.2, 0, 0.05]], [0.012, 0.006], rgb("#4a7aa8")), C([[-0.12, 0, 0], [-0.2, 0, -0.05]], [0.012, 0.006], rgb("#4a7aa8")),
      C([[0.0, 0, 0.05], [-0.05, 0, 0.08]], [0.01, 0.005], rgb("#4a7aa8")), olhos(0.08, 0.025, 0.015, 0.01)], 1 / 64);
  },
};
const CORES_GRAZIUS = [["#e8c040", "#4a2a12"], ["#e88a30", "#3a2010"], ["#d83a2a", "#2a1210"], ["#8a4ad8", "#f0d040"], ["#3a8ae8", "#f0e0a0"]];

// ---------- voadores (pássaros do bando, abutre, morcego) ----------
// asa: 0 = aberta pra cima, 1 = reta, 2 = pra baixo
function voador(tipo, asa) {
  const ang = [0.55, 0, -0.5][asa];
  if (tipo === "abutre") {
    const P = rgb("#3a2a1e"), C2 = rgb("#5a4030");
    const asaP = (s) => { const pts = [[0, s * 0.08, 0], [-0.05, s * 0.32, Math.sin(ang) * 0.18], [-0.12, s * 0.58, Math.sin(ang) * 0.36]]; return C(pts, [0.07, 0.065, 0.04], (x, y, z) => esc(Math.abs(y) > 0.48 ? P : C2, 0.85 + 0.3 * hash(Math.floor(x * 60), Math.floor(y * 60), 9))); };
    return montar([E([0, 0, 0], [0.18, 0.08, 0.07], C2), asaP(1), asaP(-1), C([[0.15, 0, 0.02], [0.26, 0, 0.03]], [0.035, 0.03], rgb("#d8a8a0")), C([[0.27, 0, 0.03], [0.31, 0, 0.0]], [0.015, 0.008], rgb("#e8d8b0"), 1),
      C([[-0.16, 0, 0], [-0.26, 0, 0]], [0.06, 0.03], P), olhos(0.27, 0.025, 0.045, 0.008)], 1 / 40);
  }
  if (tipo === "morcego") {
    const P = rgb("#2a1830");
    const asaP = (s) => [C([[0, s * 0.03, 0], [-0.02, s * 0.12, Math.sin(ang) * 0.08], [-0.05, s * 0.22, Math.sin(ang) * 0.14]], [0.03, 0.035, 0.02], P)];
    return montar([E([0, 0, 0], [0.05, 0.035, 0.035], P), asaP(1), asaP(-1), par(C([[0.04, 0.015, 0.03], [0.04, 0.02, 0.06]], [0.01, 0.004], P)), olhos(0.05, 0.015, 0.012, 0.006)], 1 / 64);
  }
  const P = rgb("#2a2a34"); // passarinho do bando
  const asaP = (s) => C([[0, s * 0.02, 0], [-0.01, s * 0.08, Math.sin(ang) * 0.05], [-0.03, s * 0.14, Math.sin(ang) * 0.09]], [0.018, 0.016, 0.008], P);
  return montar([E([0, 0, 0], [0.05, 0.025, 0.025], P), E([0.045, 0, 0.012], [0.02, 0.02, 0.02], P), asaP(1), asaP(-1), C([[-0.04, 0, 0], [-0.08, 0, 0.005]], [0.012, 0.006], P)], 1 / 80);
}

// ---------- quais poses existem e como montar cada uma ----------
const QUADROS = 4;
function fazer(nome, pose, v) {
  if (ESPECIES[nome]) return quadrupede(ESPECIES[nome], pose);
  if (AVES[nome]) return ave(AVES[nome], pose);
  if (PEQUENOS[nome]) return PEQUENOS[nome](pose, v);
  return null;
}
const POSES = { p: { f: null }, b: { f: null, baixa: true }, d: { f: null, deitado: true } };
for (let i = 0; i < QUADROS; i++) POSES["a" + i] = { f: i / QUADROS };
export const montarBicho = (nome, pose, v) => fazer(nome, POSES[pose] || POSES.p, v);
export const TEM_3D = new Set([...Object.keys(ESPECIES), ...Object.keys(AVES), ...Object.keys(PEQUENOS)]);
const SEM_POSE = new Set(["pato", "picapau", "peixe"]); // estes só têm o jeito parado

export class Bichos3D {
  constructor() {
    this.modelos = new Map();
    this.topos = new Map();
    this.fila = [];
    this.pedidos = new Set();
    this.rodando = false;
    // vai montando todos aos poucos, desde o começo (assim, quando aparecerem, já estão prontos)
    setTimeout(() => {
      for (const n of TEM_3D) for (const p of SEM_POSE.has(n) ? ["p"] : ["p", "a0", "a1", "a2", "a3", "b", "d"]) this.modelo(n, p, 0);
      for (let v = 1; v < CORES_GRAZIUS.length; v++) for (const p of ["p", "a0", "a1", "a2", "a3"]) this.modelo("grazius", p, v);
      for (const t of ["bando", "abutre", "morcego"]) for (let a = 0; a < 3; a++) this.voo(t, a);
    }, 2500);
  }
  // pede um modelo; devolve null enquanto não está pronto (é montado depois, sem travar o jogo)
  modelo(nome, pose = "p", v = 0) {
    if (SEM_POSE.has(nome)) pose = "p";
    const chave = nome + ":" + pose + ":" + v;
    const m = this.modelos.get(chave);
    if (m !== undefined) return m;
    if (!this.pedidos.has(chave)) { this.pedidos.add(chave); this.encomendar("bicho", chave, [nome, pose, v], () => montarBicho(nome, pose, v)); }
    return null;
  }
  voo(tipo, asa) {
    const chave = "voo:" + tipo + ":" + asa;
    const m = this.modelos.get(chave);
    if (m !== undefined) return m;
    if (!this.pedidos.has(chave)) { this.pedidos.add(chave); this.encomendar("voador", chave, [tipo, asa], () => voador(tipo, asa)); }
    return null;
  }
  encomendar(tipo, chave, args, aqui) {
    encomendar(tipo, args, (m) => this.modelos.set(chave, m), () => { this.fila.push([chave, aqui]); this.rodar(); });
  }
  rodar() { // sem a oficina: monta aqui mesmo, aos poucos
    if (this.rodando) return;
    this.rodando = true;
    const passo = (prazo) => {
      const ate = performance.now() + 8;
      while (this.fila.length && performance.now() < ate) {
        const [chave, f] = this.fila.shift();
        let m = null;
        try { m = f(); } catch (e) { console.warn("modelo", chave, e); }
        this.modelos.set(chave, m);
        if (prazo?.timeRemaining && prazo.timeRemaining() < 2) break;
      }
      if (this.fila.length) agendar(); else this.rodando = false;
    };
    const agendar = () => (window.requestIdleCallback ? requestIdleCallback(passo, { timeout: 250 }) : setTimeout(passo, 30));
    agendar();
  }

  // ---------- visão de cima: o modelo desenhado de lado ----------
  // devolve { d, e, w, h } (como os desenhos antigos), com o dobro de pixels; ou null se ainda não está pronto
  topo(nome, pose, v, antigo) {
    const chave = nome + ":" + pose + ":" + v;
    if (this.topos.has(chave)) return this.topos.get(chave);
    const m = this.modelo(nome, pose, v);
    if (!m) return null;
    const r = desenhoDeLado(m, nome, antigo);
    this.topos.set(chave, r);
    return r;
  }
}

// projeta o modelo de lado (um pouquinho de cima) num desenho de pixel, com contorno escuro
const ESCALA_TOPO = { cavalo: 0.72, camelo: 0.7, alce: 0.7, cervo: 0.8, avestruz: 0.66, ema: 0.72 };
function desenhoDeLado(m, nome, antigo, kFixo = 0) {
  // quantos pixels de desenho por tile (2 pixels por pixel de arte; os pequenos ficam maiores que o real,
  // do tamanho do desenho antigo, para continuarem fáceis de ver)
  let alt = 0, xa = 1e9, xb = -1e9;
  for (let i = 0; i < m.n; i++) { alt = Math.max(alt, m.z[i]); xa = Math.min(xa, m.x[i]); xb = Math.max(xb, m.x[i]); }
  let k = kFixo || ESCALA_TOPO[nome] || 1;
  if (antigo && !kFixo) {
    const kAlt = (antigo.h * 0.95) / (alt * 16), kLarg = (antigo.w * 1.1) / ((xb - xa) * 16);
    k = Math.max(k, Math.min(kAlt, kLarg));
  }
  const D = 32 * k, INC = 0.42; // INC: o quanto a profundidade "desce" (vista um pouco de cima)
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, yMax = -1e9;
  for (let i = 0; i < m.n; i++) yMax = Math.max(yMax, m.y[i]);
  const proj = (i) => [m.x[i] * D, (-m.z[i] + (m.y[i] - yMax) * INC) * D];
  for (let i = 0; i < m.n; i++) { const [a, b] = proj(i); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  const tam = Math.max(1, m.s * D);
  const W = Math.ceil(x1 - x0 + tam + 4) + 2, H = Math.ceil(y1 - y0 + tam + 3);
  const W2 = W + (W % 2), H2 = H + (H % 2);
  const prof = new Float32Array(W2 * H2).fill(-1e9), cor = new Uint32Array(W2 * H2);
  const ox = -x0 + 2 + tam / 2, oy = H2 - 1 - y1 - tam / 2;
  for (let i = 0; i < m.n; i++) {
    const [a, b] = proj(i), d = m.y[i] + m.z[i] * 0.01;
    const xa = Math.floor(a + ox - tam / 2 + 0.5), ya = Math.floor(b + oy - tam / 2 + 0.5), n = Math.max(1, Math.round(tam));
    const c = (255 << 24) | (m.b[i] << 16) | (m.g[i] << 8) | m.r[i];
    for (let yy = ya; yy < ya + n; yy++) for (let xx = xa; xx < xa + n; xx++) {
      if (xx < 0 || yy < 0 || xx >= W2 || yy >= H2) continue;
      const o = yy * W2 + xx;
      if (d > prof[o]) { prof[o] = d; cor[o] = c; }
    }
  }
  // contorno escuro (como os desenhos do jogo)
  const saida = new Uint32Array(cor);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const o = y * W2 + x;
    if (cor[o]) continue;
    const viz = (x > 0 && cor[o - 1]) || (x < W2 - 1 && cor[o + 1]) || (y > 0 && cor[o - W2]) || (y < H2 - 1 && cor[o + W2]);
    if (viz) { const c = viz; saida[o] = (235 << 24) | ((((c >> 16) & 255) * 0.3) << 16) | ((((c >> 8) & 255) * 0.28) << 8) | ((c & 255) * 0.26); }
  }
  const canvas = (espelho) => {
    const c = document.createElement("canvas");
    c.width = W2; c.height = H2;
    const g = c.getContext("2d"), img = g.createImageData(W2, H2), d32 = new Uint32Array(img.data.buffer);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) d32[y * W2 + (espelho ? W2 - 1 - x : x)] = saida[y * W2 + x];
    g.putImageData(img, 0, 0);
    return c;
  };
  return { d: canvas(false), e: canvas(true), w: W2 / 2, h: H2 / 2 };
}

// peças e ajudantes usados também pelos seres (seres3d.js) e pelos dragões
export { voador, montar, E, C, par, lado, olhos, quadrupede, pelo, perna, rgb, esc, mix, hash, TAU, desenhoDeLado };
