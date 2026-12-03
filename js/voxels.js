// Beta 4.0 · Parte 10: MINIATURAS EM VOXEL na primeira pessoa.
// Coisas pequenas que eram só pintadas no chão (flores, cogumelos, cactos, samambaias...) ou figuras
// chapadas em pé (os fósseis gigantes) viram objetos de verdade, feitos de cubinhos de pixel ("voxels").
// Cada cubinho é desenhado como um quadradinho na tela, do tamanho certo para a distância, e guarda a
// distância no zb (então fica atrás ou na frente das árvores, bichos e casas direitinho).
// A luz de cada cubinho é calculada uma vez (o sol vem do noroeste, lá de cima): o lado virado para o sol
// fica mais claro, as frestas ficam escuras. Continua sendo pixel art, só que de pé no mundo.

const hash = (x, y, z = 0) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LUZ = (() => { const v = [-0.5, -0.6, 0.75], n = Math.hypot(...v); return v.map((a) => a / n); })();

// ---------- construção de modelos ----------
// Uma grade de cubinhos (lado s, em tiles). pintar(x, y, z) recebe o centro do cubinho (em tiles,
// com (0,0,0) no chão, no meio do objeto) e devolve a cor [r,g,b] (ou [r,g,b,1] se brilha no escuro), ou null.
export function modelo(s, x0, x1, y0, y1, z0, z1, pintar, opc = {}) {
  const nx = Math.ceil((x1 - x0) / s), ny = Math.ceil((y1 - y0) / s), nz = Math.ceil((z1 - z0) / s);
  const cor = new Array(nx * ny * nz);
  const id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = pintar(x0 + (i + 0.5) * s, y0 + (j + 0.5) * s, z0 + (k + 0.5) * s);
    if (c) cor[id(i, j, k)] = c;
  }
  const cheio = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && !!cor[id(i, j, k)];
  const xs = [], ys = [], zs = [], cs = [], brilho = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = cor[id(i, j, k)];
    if (!c) continue;
    // só os cubinhos da casca (os de dentro nunca aparecem)
    if (cheio(i - 1, j, k) && cheio(i + 1, j, k) && cheio(i, j - 1, k) && cheio(i, j + 1, k) && cheio(i, j, k - 1) && cheio(i, j, k + 1)) continue;
    // normal = para onde estão os vizinhos vazios; e quanto está "fechado" em volta (frestas mais escuras)
    let n0 = 0, n1 = 0, n2 = 0, oc = 0;
    for (let c2 = -1; c2 <= 1; c2++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b && !c2) continue;
      if (cheio(i + a, j + b, k + c2)) { oc++; continue; }
      n0 += a; n1 += b; n2 += c2;
    }
    const nn = Math.hypot(n0, n1, n2) || 1;
    const d = (n0 * LUZ[0] + n1 * LUZ[1] + n2 * LUZ[2]) / nn;
    let lum = (opc.plano ? 0.9 : 0.8) + (opc.plano ? 0.18 : 0.36) * Math.max(0, d) - 0.1 * Math.max(0, -d);
    lum *= 1 - Math.max(0, oc - 9) * 0.022;                           // oclusão: fresta escura
    lum *= (opc.plano ? 0.97 : 0.93) + (opc.plano ? 0.06 : 0.14) * hash(i + 7, j * 3 + 1, k * 5 + 2); // grão
    const L = c[3] ? 1 : lum;
    xs.push(x0 + (i + 0.5) * s); ys.push(y0 + (j + 0.5) * s); zs.push(z0 + (k + 0.5) * s);
    cs.push([Math.min(255, c[0] * L), Math.min(255, c[1] * L), Math.min(255, c[2] * L)]);
    brilho.push(c[3] ? 1 : 0);
  }
  const n = xs.length;
  const m = { n, s, x: new Float32Array(xs), y: new Float32Array(ys), z: new Float32Array(zs), r: new Uint8Array(n), g: new Uint8Array(n), b: new Uint8Array(n), luz: new Uint8Array(brilho), raio: 0 };
  for (let i = 0; i < n; i++) {
    m.r[i] = cs[i][0]; m.g[i] = cs[i][1]; m.b[i] = cs[i][2];
    m.raio = Math.max(m.raio, Math.hypot(m.x[i], m.y[i]));
  }
  m.zMax = Math.max(z1, 0);
  return m;
}

// distância de um ponto até o segmento a→b (para ossos, caules, galhos)
export function segDist(px, py, pz, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
  const wx = px - a[0], wy = py - a[1], wz = pz - a[2];
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy + wz * vz) / (vx * vx + vy * vy + vz * vz || 1)));
  return [Math.hypot(wx - vx * t, wy - vy * t, wz - vz * t), t];
}
// caminho de ossos: lista de pontos e raio em cada ponto; devolve a distância até a "casca" (negativo = dentro)
export function tubo(px, py, pz, pts, raios) {
  let melhor = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [d, t] = segDist(px, py, pz, pts[i], pts[i + 1]);
    const r = raios[i] + (raios[i + 1] - raios[i]) * t;
    if (d - r < melhor) melhor = d - r;
  }
  return melhor;
}
export const elipsoide = (px, py, pz, cx, cy, cz, rx, ry, rz) => Math.hypot((px - cx) / rx, (py - cy) / ry, (pz - cz) / rz) - 1;

// ---------- fósseis gigantes ----------
const OSSO = rgb("#efe4c8"), OSSO2 = rgb("#d8c8a2"), OSSO_VELHO = rgb("#c8b48a"), BURACO = rgb("#3a2a1a");
// cor do osso: mais amarelado embaixo (perto da areia), manchas e rachaduras finas
function corOsso(x, y, z) {
  const k = hash(Math.floor(x * 24), Math.floor(y * 24), Math.floor(z * 24));
  if (k < 0.04) return OSSO_VELHO;
  const base = z < 0.12 ? OSSO_VELHO : k < 0.3 ? OSSO2 : OSSO;
  return base;
}
const FOSSEIS = {
  // costelas de um bicho enorme: espinha por cima e as costelas em arco até a areia, dos dois lados
  costelas() {
    const ossos = [];
    const esp = [], er = [];
    for (let i = 0; i <= 12; i++) { const x = -1.45 + i * 0.24; esp.push([x, 0, 0.78 - Math.abs(x) * 0.18 + Math.sin(i * 0.8) * 0.02]); er.push(0.07 - Math.abs(x) * 0.012); }
    ossos.push([esp, er]);
    for (let k = 0; k < 7; k++) {
      const x = -1.05 + k * 0.35, hr = 0.78 - Math.abs(x) * 0.18, larg = 0.62 - Math.abs(k - 3) * 0.06;
      for (const lado of [-1, 1]) {
        const pts = [], rs = [];
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * Math.PI * 0.62;
          pts.push([x + Math.sin(a) * 0.08 * lado * 0.2, lado * Math.sin(a) * larg, hr * Math.cos(a) - 0.04]);
          rs.push(0.042 - i * 0.0018);
        }
        ossos.push([pts, rs]);
      }
    }
    return modelo(1 / 32, -1.6, 1.6, -0.75, 0.75, -0.05, 0.92, (x, y, z) => {
      for (const [pts, rs] of ossos) if (tubo(x, y, z, pts, rs) < 0) return corOsso(x, y, z);
      return null;
    });
  },
  // crânio com chifre, buracos dos olhos, focinho comprido e dentes
  cranio() {
    const chifre = [], cr = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; chifre.push([-0.42 - t * 0.38, -0.12 * t, 0.5 + t * 0.55 - t * t * 0.12]); cr.push(0.1 - t * 0.085); }
    const chifre2 = chifre.map(([x, y, z]) => [x, -y + 0.0, z]).map(([x, y, z], i) => [x, 0.22 + i * 0.012, z]);
    const chifre1 = chifre.map(([x, y, z], i) => [x, -0.22 - i * 0.012, z]);
    return modelo(1 / 32, -0.95, 1.0, -0.5, 0.5, -0.05, 1.1, (x, y, z) => {
      const caixa = elipsoide(x, y, z, -0.25, 0, 0.34, 0.42, 0.36, 0.34);
      const focinho = elipsoide(x, y, z, 0.42, 0, 0.26, 0.5, 0.22 - Math.max(0, x - 0.4) * 0.12, 0.18);
      const queixo = elipsoide(x, y, z, 0.3, 0, 0.07, 0.48, 0.2, 0.08);
      let dentro = Math.min(caixa, focinho, queixo) < 0;
      const dente = z > 0.08 && z < 0.2 && x > 0.05 && x < 0.86 && Math.abs(Math.abs(y) - 0.15) < 0.035 && Math.floor(x * 18) % 2 === 0;
      if (!dentro && !dente && tubo(x, y, z, chifre1, cr) >= 0 && tubo(x, y, z, chifre2, cr) >= 0) return null;
      // buracos dos olhos (dos dois lados) e do nariz: vazados, com o fundo escuro
      const olho = Math.min(elipsoide(x, Math.abs(y), z, 0.02, 0.3, 0.42, 0.13, 0.12, 0.1), elipsoide(x, Math.abs(y), z, 0.82, 0.12, 0.34, 0.06, 0.05, 0.04));
      if (olho < 0) return null;
      if (olho < 0.5 && dentro) return BURACO;
      // boca: fenda escura entre o focinho e o queixo
      if (dentro && z > 0.13 && z < 0.16 && x > 0.1) return BURACO;
      return dente ? OSSO : corOsso(x, y, z);
    });
  },
  // espinha comprida serpenteando, cada vértebra com o espinho pra cima
  espinha() {
    return modelo(1 / 32, -1.75, 1.75, -0.4, 0.4, -0.05, 0.62, (x, y, z) => {
      const k = Math.round((x + 1.6) / 0.29);
      if (k < 0 || k > 11) return null;
      const cx = -1.6 + k * 0.29, cy = Math.sin(k * 0.6) * 0.18, s = 1 - Math.abs(k - 5.5) * 0.04;
      const corpo = elipsoide(x, y, z, cx, cy, 0.12, 0.11 * s, 0.13 * s, 0.11 * s);
      const espinho = tubo(x, y, z, [[cx, cy, 0.15], [cx - 0.05, cy, 0.42 * s + (k % 2) * 0.08]], [0.04, 0.018]);
      const lados = tubo(x, y, z, [[cx, cy - 0.2 * s, 0.1], [cx, cy + 0.2 * s, 0.1]], [0.025, 0.025]);
      return Math.min(corpo, espinho, lados) < 0 ? corOsso(x, y, z) : null;
    });
  },
  // presa gigante curvada saindo da areia
  presa() {
    const pts = [], rs = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([-0.5 + t * 0.95, 0, Math.sin(t * 2.2) * 1.45]); rs.push(0.2 * (1 - t) + 0.012); }
    return modelo(1 / 32, -0.8, 0.7, -0.3, 0.3, -0.05, 1.55, (x, y, z) => {
      const d = tubo(x, y, z, pts, rs);
      if (d >= 0) return null;
      // anéis de crescimento
      const anel = Math.sin((x + z) * 26) > 0.86;
      return anel ? OSSO2 : corOsso(x, y, z);
    });
  },
  // asa de dragão antigo: o osso do braço e cinco dedos compridos abertos como um leque, meio de pé
  asa() {
    const ossos = [[[[-1.1, 0, 0.05], [-0.5, 0, 0.35], [-0.1, 0, 0.55]], [0.09, 0.08, 0.07]]];
    for (let k = 0; k < 5; k++) {
      const a = -0.25 + k * 0.38, pts = [[-0.1, 0, 0.55]], rs = [0.06];
      for (let i = 1; i <= 6; i++) {
        const t = i / 6, r = t * 1.25;
        pts.push([-0.1 + Math.cos(a) * r, Math.sin(a) * r * 0.25 - 0.05 * k, 0.55 + Math.sin(a + 0.5) * r * 0.55 - t * t * 0.35]);
        rs.push(0.05 - t * 0.035);
      }
      ossos.push([pts, rs]);
    }
    return modelo(1 / 32, -1.25, 1.3, -0.5, 0.35, -0.05, 1.35, (x, y, z) => {
      for (const [pts, rs] of ossos) if (tubo(x, y, z, pts, rs) < 0) return corOsso(x, y, z);
      // juntas: bolinhas nas pontas dos ossos
      return elipsoide(x, y, z, -0.1, 0, 0.55, 0.12, 0.12, 0.12) < 0 ? corOsso(x, y, z) : null;
    });
  },
  // cauda comprida, vértebras diminuindo até a ponta, com espinhos
  cauda() {
    return modelo(1 / 32, -1.75, 1.75, -0.45, 0.45, -0.05, 0.5, (x, y, z) => {
      const k = Math.round((x + 1.55) / 0.24);
      if (k < 0 || k > 13) return null;
      const cx = -1.55 + k * 0.24, cy = Math.sin(k * 0.5) * 0.25, s = 1 - k * 0.055;
      const corpo = elipsoide(x, y, z, cx, cy, 0.1 * s + 0.02, 0.1 * s, 0.11 * s, 0.1 * s);
      const espinho = k % 2 === 0 ? tubo(x, y, z, [[cx, cy, 0.12 * s], [cx + 0.06, cy, 0.12 * s + 0.2 * s]], [0.035 * s, 0.01]) : 1;
      return Math.min(corpo, espinho) < 0 ? corOsso(x, y, z) : null;
    });
  },
};
const AREIA = [rgb("#d2ae68"), rgb("#dab872"), rgb("#c8a25c"), rgb("#e2c282")];
// areia remexida em volta do fóssil (um montinho baixo com ondinhas)
function monte(rx, ry, alt) {
  return modelo(1 / 28, -rx, rx, -ry, ry, -0.02, alt + 0.04, (x, y, z) => {
    const d = Math.hypot(x / rx, y / ry);
    if (d > 1) return null;
    const onda = Math.sin(x * 9 + y * 3 + Math.sin(y * 5) * 1.5);
    const h = alt * (1 - d * d) + onda * 0.01 * (1 - d);
    if (z > h) return null;
    // faixas suaves das ondinhas (sem xadrez), e uns grãos escuros
    if (hash(Math.floor(x * 28), Math.floor(y * 28), 3) < 0.05) return AREIA[2];
    return onda > 0.55 ? AREIA[3] : onda < -0.6 ? AREIA[2] : d > 0.8 ? AREIA[0] : AREIA[1];
  }, { plano: true });
}

// ---------- plantinhas e enfeites (no mesmo lugar onde a visão de cima pinta) ----------
const VERDE = rgb("#4a9a3a"), VERDE2 = rgb("#2f7a2a"), VERDE3 = rgb("#6ac04a");
function flor(petala, miolo, brilha, tropical) {
  const P = rgb(petala), M = rgb(miolo), alt = tropical ? 0.3 : 0.22, luz = brilha ? 1 : 0;
  const pet = (c) => (luz ? [...c, 1] : c);
  return modelo(1 / 40, -0.14, 0.14, -0.14, 0.14, 0, alt + 0.08, (x, y, z) => {
    const r = Math.hypot(x, y);
    // caule com uma folhinha
    if (r < 0.014 && z < alt) return VERDE2;
    if (z > alt * 0.35 && z < alt * 0.35 + 0.025 && x > 0 && x < 0.08 && Math.abs(y - x * 0.3) < 0.02) return VERDE;
    // flor: miolo e pétalas em volta (5 pétalas), um pouco inclinadas pra cima
    const dz = z - alt;
    if (Math.hypot(x, y, dz * 1.4) < 0.032) return pet(M);
    const a = Math.atan2(y, x), pet5 = Math.cos(a * 5) * 0.5 + 0.5;
    if (r < 0.055 + 0.055 * pet5 && Math.abs(dz - r * 0.35) < 0.02) return pet(r > 0.07 ? P.map((c) => c * 0.86) : P);
    if (tropical && r < 0.03 && dz > 0 && dz < 0.06) return pet(M);
    return null;
  });
}
function cogumelo(chapeu, pinta, pe, brilha) {
  const C = rgb(chapeu), Pi = rgb(pinta), Pe = rgb(pe), luz = brilha ? 1 : 0;
  const g = (c) => (luz ? [...c, 1] : c);
  return modelo(1 / 40, -0.13, 0.13, -0.13, 0.13, 0, 0.26, (x, y, z) => {
    const r = Math.hypot(x, y);
    if (z < 0.13 && r < 0.03 + (0.13 - z) * 0.08) return Pe; // pé, mais largo embaixo
    // chapéu em cúpula
    const dz = z - 0.12;
    if (dz >= 0 && Math.hypot(r / 0.12, dz / 0.11) < 1) {
      if (Math.hypot(r / 0.12, dz / 0.11) > 0.82 && hash(Math.floor(x * 40), Math.floor(y * 40), Math.floor(z * 40)) < 0.2) return g(Pi); // pintinhas
      return g(C);
    }
    if (dz >= -0.015 && dz < 0 && r < 0.115) return Pe.map((c) => c * 0.75); // lamelas embaixo do chapéu
    return null;
  });
}
function cacto() {
  const C1 = rgb("#5aae4a"), C2 = rgb("#3f8e3a"), ESP = rgb("#f0e8c0");
  return modelo(1 / 32, -0.2, 0.2, -0.1, 0.1, 0, 0.62, (x, y, z) => {
    const tronco = Math.hypot(x, y) < 0.065 && z < 0.55 || Math.hypot(x, y, z - 0.55) < 0.065;
    const b1 = tubo(x, y, z, [[0, 0, 0.22], [-0.13, 0, 0.24], [-0.14, 0, 0.42]], [0.04, 0.04, 0.04]) < 0;
    const b2 = tubo(x, y, z, [[0, 0, 0.3], [0.12, 0, 0.32], [0.13, 0, 0.47]], [0.038, 0.038, 0.038]) < 0;
    if (!tronco && !b1 && !b2) return null;
    if (hash(Math.floor(x * 32), Math.floor(y * 32), Math.floor(z * 32)) < 0.07) return ESP; // espinhos
    return Math.sin(Math.atan2(y, x) * 6) > 0.4 ? C2 : C1; // gomos
  });
}
function samambaia() {
  const fol = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3, pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([Math.cos(a) * t * 0.3, Math.sin(a) * t * 0.3, Math.sin(t * 2.2) * 0.26]); }
    fol.push([pts, a]);
  }
  return modelo(1 / 40, -0.34, 0.34, -0.34, 0.34, 0, 0.32, (x, y, z) => {
    for (const [pts, a] of fol) {
      const [d, t] = segDist(x, y, z, pts[0], pts[6]);
      // folha: lâmina fina com folíolos dos lados (curvada para cima)
      let melhor = 1e9;
      for (let i = 0; i < 6; i++) melhor = Math.min(melhor, segDist(x, y, z, pts[i], pts[i + 1])[0]);
      const larg = 0.05 * Math.sin(t * Math.PI) + 0.006;
      if (melhor < larg && (melhor < 0.012 || Math.floor(t * 14) % 2 === 0)) return melhor < 0.012 ? VERDE2 : (t > 0.6 ? VERDE3 : VERDE);
      void d; void a;
    }
    return null;
  });
}
function arbustoSeco() {
  const G1 = rgb("#8a6a3a"), G2 = rgb("#a8844a");
  const galhos = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, t = 0.12 + (k % 3) * 0.05;
    galhos.push([[0, 0, 0], [Math.cos(a) * 0.1, Math.sin(a) * 0.1, t], [Math.cos(a + 0.4) * 0.2, Math.sin(a + 0.4) * 0.2, t + 0.1]]);
  }
  return modelo(1 / 40, -0.24, 0.24, -0.24, 0.24, 0, 0.3, (x, y, z) => {
    for (const g of galhos) if (tubo(x, y, z, g, [0.018, 0.012, 0.006]) < 0) return hash(Math.floor(z * 40), 1) < 0.5 ? G1 : G2;
    return null;
  });
}
function galho() {
  const G1 = rgb("#5a3a1e"), G2 = rgb("#7a5230");
  return modelo(1 / 40, -0.2, 0.2, -0.1, 0.1, 0, 0.08, (x, y, z) => {
    const d = tubo(x, y, z, [[-0.18, 0.02, 0.025], [0.05, -0.01, 0.03], [0.18, 0.04, 0.025]], [0.025, 0.022, 0.015]);
    const f = tubo(x, y, z, [[0.05, -0.01, 0.03], [0.12, -0.08, 0.04]], [0.012, 0.008]);
    return Math.min(d, f) < 0 ? (Math.floor(x * 30) % 3 === 0 ? G1 : G2) : null;
  });
}

// Parte 11: tufinhos de grama de pé (só perto do Yanjiro), da cor de cada campo
const GRAMAS = {
  G: ["#3f8a32", "#5aa844", "#8ad062"], F: ["#1e4426", "#2e5e32", "#4a8040"], O: ["#1c6420", "#2e8a2a", "#64b844"],
  E: ["#1c5660", "#2e8088", "#6ad0c4"], I: ["#34443a", "#4e6050", "#8a9a7a"], T: ["#2e6a2a", "#3f8a32", "#6ab04a"],
};
function tufo(ch, variante) {
  const [c0, c1, c2] = GRAMAS[ch].map(rgb), n = 6 + variante * 2, laminas = [];
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + variante, alt = 0.09 + hash(k, variante, 9) * 0.1, inc = 0.03 + hash(k, variante, 4) * 0.05;
    const r0 = hash(k, variante, 2) * 0.03;
    laminas.push([[Math.cos(a) * r0, Math.sin(a) * r0, 0], [Math.cos(a) * (r0 + inc * 0.5), Math.sin(a) * (r0 + inc * 0.5), alt * 0.6], [Math.cos(a) * (r0 + inc), Math.sin(a) * (r0 + inc), alt]]);
  }
  return modelo(1 / 48, -0.11, 0.11, -0.11, 0.11, 0, 0.21, (x, y, z) => {
    for (const l of laminas) {
      if (z > l[2][2]) continue;
      if (tubo(x, y, z, l, [0.012, 0.009, 0.004]) < 0) { const f = z / l[2][2]; return f > 0.7 ? c2 : f > 0.3 ? c1 : c0; }
    }
    return null;
  });
}

// ---------- a classe que guarda os modelos e desenha ----------
export class Voxels {
  constructor(mapa, hMapa) {
    this.mapa = mapa;
    this.h = hMapa; // o mesmo hash do mapa.js (para as plantinhas ficarem no lugar onde a visão de cima pinta)
    this.modelos = new Map();
    this.enfeites = new Map();
    // os modelos grandes (fósseis, montes de areia, bandeira) são montados aos poucos, quando o navegador
    // está folgado: montar um fóssil leva um tempinho e travaria o jogo bem na hora de vê-lo
    this.fila = [...Object.keys(FOSSEIS).map((k) => ["f:" + k, FOSSEIS[k]]), ["monte" + true, () => monte(1.75, 0.85, 0.14)], ["monte" + false, () => monte(1.85, 0.7, 0.07)],
      ...Array.from({ length: 12 }, (_, f) => ["band" + f, () => bandeira(f)])];
    const proximo = () => {
      const [chave, fazer] = this.fila.shift() || [];
      if (!chave) return;
      if (!this.modelos.has(chave)) this.modelos.set(chave, fazer());
      if (window.requestIdleCallback) requestIdleCallback(proximo, { timeout: 2000 }); else setTimeout(proximo, 60);
    };
    setTimeout(proximo, 1500);
  }
  mod(chave, fazer) {
    let m = this.modelos.get(chave);
    if (!m) { m = fazer(); this.modelos.set(chave, m); }
    return m;
  }
  // (ainda não montado = null: aparece assim que ficar pronto)
  fossil(tipo) { return this.modelos.get("f:" + (FOSSEIS[tipo] ? tipo : "espinha")) || null; }
  monte(grande) { return this.modelos.get("monte" + !!grande) || null; }
  bandeira(t) { return this.modelos.get("band" + (Math.floor(t * 6) % 12)) || null; }

  // as plantinhas de um tile (mesma regra do mapa.decorar)
  doTile(x, y) {
    const chave = y * 100000 + x;
    let l = this.enfeites.get(chave);
    if (l) return l;
    l = [];
    const m = this.mapa, c = m.tile(x, y), h = this.h, P = 16;
    const R = (i) => h(x, y, 50 + i);
    const lugar = (i, mm = 2) => [(x * P + mm + Math.floor(R(i) * (P - 2 * mm)) + 0.5) / P, (y * P + mm + Math.floor(R(i + 1) * (P - 2 * mm)) + 0.5) / P];
    const por = (k, fazer, [wx, wy], giro = 0) => l.push({ m: this.mod(k, fazer), wx, wy, giro });
    switch (c) {
      case "G": if (R(0) < 0.16) { const p = ["#ffd84a", "#fff6e8", "#ff8fb8", "#b99cff"][Math.floor(R(3) * 4)]; por("flor" + p, () => flor(p, p === "#ffd84a" ? "#e8701a" : "#ffc83a"), lugar(1, 3), R(2) * 6.28); } break;
      case "F":
        if (R(0) < 0.09) por("cog", () => cogumelo("#d8342c", "#ffffff", "#f1e3c8"), lugar(1, 3));
        if (R(3) < 0.08) { const [gx, gy] = lugar(4); por("galho", galho, [gx + 0.1, gy], R(5) * 6.28); }
        break;
      case "E":
        if (R(0) < 0.14) { const p = ["#9ef0ff", "#d8c8ff", "#ffffff"][Math.floor(R(3) * 3)]; por("fesp" + p, () => flor(p, "#4ad8ff", true), lugar(1, 3), R(2) * 6.28); }
        if (R(4) < 0.07) por("cogaz", () => cogumelo("#3a8ad8", "#9ae0ff", "#d8e8f0", true), lugar(5, 3));
        break;
      case "O":
        if (R(0) < 0.12) { const p = ["#ff3a4a", "#ff8a1a", "#ff5ab8", "#fff04a"][Math.floor(R(3) * 4)]; por("ftr" + p, () => flor(p, "#fff6c8", false, true), lugar(1, 3), R(2) * 6.28); }
        if (R(4) < 0.12) { const [sx, sy] = lugar(5, 3); por("sam", samambaia, [sx, sy - 0.12]); }
        break;
      case "D":
        if (R(3) < 0.06) { const [cx, cy] = lugar(4, 4); por("cacto", cacto, [cx + 0.03, cy + 0.3]); }
        if (R(6) < 0.06) por("arb", arbustoSeco, lugar(4, 3));
        break;
      case "d":
        if (R(6) < 0.06) por("arb", arbustoSeco, lugar(4, 3));
        break;
    }
    this.enfeites.set(chave, l);
    if (this.enfeites.size > 20000) this.enfeites.clear();
    return l;
  }

  // tufinhos de grama do tile (3 a 5, em lugares fixos)
  tufos(x, y) {
    const c = this.mapa.tile(x, y);
    if (!GRAMAS[c]) return null;
    this.cacheTufos ??= new Map();
    const chave = y * 100000 + x;
    let l = this.cacheTufos.get(chave);
    if (l) return l;
    l = [];
    const h = this.h, n = 3 + Math.floor(h(x, y, 300) * 3);
    for (let i = 0; i < n; i++) {
      const v = Math.floor(h(x, y, 310 + i) * 3);
      l.push({ m: this.mod("tufo" + c + v, () => tufo(c, v)), wx: x + 0.1 + h(x, y, 320 + i) * 0.8, wy: y + 0.1 + h(x, y, 340 + i) * 0.8, giro: h(x, y, 360 + i) * 6.28 });
    }
    this.cacheTufos.set(chave, l);
    if (this.cacheTufos.size > 20000) this.cacheTufos.clear();
    return l;
  }

  // v: { px, zb, W, H, hor, F, x, y, ang, olho, noite, neb, longe, neblina0 }
  // desenha o modelo m com o "pé" em (wx, wy) e a base na altura z0, girado de 'giro' radianos
  desenhar(v, m, wx, wy, z0 = 0, giro = 0, corte = -1) {
    if (!m) return;
    const { px, zb, W, H, hor, F, olho, noite, neb, longe, neblina0 } = v;
    const dx = Math.cos(v.ang), dy = Math.sin(v.ang);
    const rx0 = wx - v.x, ry0 = wy - v.y;
    const prof0 = rx0 * dx + ry0 * dy;
    if (prof0 < -m.raio || prof0 > longe + m.raio) return;
    const cg = Math.cos(giro), sg = Math.sin(giro), s = m.s;
    for (let i = 0; i < m.n; i++) {
      const z = m.z[i] + z0;
      if (z < corte) continue; // o que está debaixo da areia não aparece
      const lx = m.x[i] * cg - m.y[i] * sg, ly = m.x[i] * sg + m.y[i] * cg;
      const rx = rx0 + lx, ry = ry0 + ly;
      const prof = rx * dx + ry * dy;
      if (prof < 0.18 || prof > longe) continue;
      const esc = F / prof, lat = rx * -dy + ry * dx;
      const cx = W / 2 + lat * esc, cy = hor + (olho - z) * esc, tam = s * esc * 1.05;
      const xa = Math.max(0, Math.floor(cx - tam / 2)), xb = Math.min(W, Math.ceil(cx + tam / 2));
      const ya = Math.max(0, Math.floor(cy - tam / 2)), yb = Math.min(H, Math.ceil(cy + tam / 2));
      if (xa >= xb || ya >= yb) continue;
      let n = (prof - neblina0) / (longe - neblina0);
      n = n < 0 ? 0 : n > 1 ? 1 : n * n * (3 - 2 * n);
      const e = m.luz[i] ? 0 : noite * 0.6 * Math.min(1, 0.3 + prof / 4.5), n1 = 1 - n;
      const r = ((m.r[i] * (1 - e * 1.05) + 8 * e) * n1 + neb[0] * n) | 0;
      const g = ((m.g[i] * (1 - e) + 12 * e) * n1 + neb[1] * n) | 0;
      const b = ((m.b[i] * (1 - e * 0.8) + 34 * e) * n1 + neb[2] * n) | 0;
      const cor = (255 << 24) | ((b < 0 ? 0 : b) << 16) | ((g < 0 ? 0 : g) << 8) | (r < 0 ? 0 : r);
      for (let y = ya; y < yb; y++) {
        for (let x = xa, o = y * W + xa; x < xb; x++, o++) {
          if (zb[o] <= prof) continue;
          zb[o] = prof; px[o] = cor;
        }
      }
    }
  }
}

// bandeira de marcação do fóssil (pau e pano tremulando): 12 quadros da animação
function bandeira(fase) {
  const PAU = rgb("#5a3a1a"), PANO = rgb("#e03a3a"), PANO2 = rgb("#b82a2a");
  return modelo(1 / 32, -0.05, 0.5, -0.06, 0.06, 0, 1.3, (x, y, z) => {
    if (Math.hypot(x, y) < 0.03 && z < 1.25) return PAU;
    if (x > 0.02 && x < 0.45 && z > 0.85 && z < 1.22) {
      const onda = Math.sin(x * 14 - fase * 0.52) * 0.035 * (x / 0.45);
      if (Math.abs(y - onda) < 0.022 && z < 1.22 - x * 0.18) return Math.sin(x * 14 - fase * 0.52) > 0.3 ? PANO2 : PANO;
    }
    return null;
  });
}
