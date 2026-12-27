// Beta 4.0 · Parte 13: SERES REDESENHADOS (golens, raposas, lobos gigantes, serpente espiritual,
// demônios e os chefes do Reino Infernal) e os papagaios da selva, montados em 3D com cubinhos,
// igual aos animais da Parte 12 (bichos3d.js). Olhos, runas e chamas BRILHAM no escuro.
// Os fantasmas continuam sendo o desenho meio transparente das criaturas (cubinhos não ficam transparentes).

import { montar, E, C, par, olhos, quadrupede, pelo, rgb, esc, mix, hash, TAU } from "./bichos3d.js";
import { modelo } from "./voxels.js";
import { encomendar } from "./oficina.js";
import { Retratos } from "./retrato.js";

const luz = (c) => [...c, 1]; // cor que brilha no escuro
const pedra = (cores, escala = 40) => (x, y, z) => {
  const k = hash(Math.floor(x * escala), Math.floor(y * escala), Math.floor(z * escala));
  const c = cores[k < 0.25 ? 0 : k < 0.75 ? 1 : 2];
  return esc(c, 0.92 + 0.16 * hash(Math.floor(x * escala * 3), Math.floor(y * escala * 3), Math.floor(z * escala * 3)));
};

// ---------- demônios ----------
// Mesmas cores e "família" dos desenhos antigos (DEMONIOS do sobrenatural.js): corpo [escuro, médio, claro],
// olho, chama. tam: 1 comum, 2 evoluído (com asas), 3 chefe, 4 o Rei.
const INFO = {
  verde: { corpo: ["#1f5a18", "#3a8a2a", "#6ac04a"], olho: "#f0ff4a" },
  amarelo: { corpo: ["#8a6a10", "#c8a020", "#f0d050"], olho: "#ff3a1a" },
  vermelho: { corpo: ["#6a0e0e", "#b02020", "#e04a3a"], olho: "#ffd83a" },
  roxo: { corpo: ["#3e1460", "#6a2a9a", "#9a5ad0"], olho: "#ff6af0" },
  negro: { corpo: ["#0a0608", "#1e161c", "#3a2e36"], olho: "#ff2020", negro: true },
  laranja: { corpo: ["#8a3a0e", "#d8601a", "#ff8a3a"], olho: "#fff04a", evoluido: true },
  carmesim: { corpo: ["#4a0410", "#8a0a1e", "#c02a3a"], olho: "#ffffff", evoluido: true },
  purpura: { corpo: ["#3a0a4a", "#7a1a8a", "#b84ac8"], olho: "#ffe0ff", chefe: true },
  limbo: { corpo: ["#14141c", "#2a2a36", "#4a4a5a"], olho: "#8af0ff", chefe: true, negro: true },
  rainha: { corpo: ["#4a0a24", "#8a1a40", "#c83a64"], olho: "#ffd83a", chefe: true },
  rei: { corpo: ["#1a0406", "#3a0a0e", "#6a1a1e"], olho: "#ffcf3a", chefe: true },
};
function demonio(tipo, pose) {
  const d = INFO[tipo], tam = tipo === "rei" ? 4 : d.chefe ? 3 : d.evoluido ? 2 : 1;
  const u = [0, 1, 1.25, 1.6, 1.95][tam]; // tudo cresce junto
  const [ce, cm, cc] = d.corpo.map(rgb), olho = rgb(d.olho);
  const chifre = d.negro ? [rgb("#3a3036"), rgb("#5a4e56"), rgb("#8a7e86")] : [rgb("#8a7a6a"), rgb("#c8b8a0"), rgb("#efe4cc")];
  // pele com escamas: mais clara na frente (peito e barriga), escura nas costas
  const pele = (x, y, z) => {
    const g = 0.9 + 0.2 * hash(Math.floor(x * 40 / u), Math.floor(y * 40 / u), Math.floor(z * 40 / u));
    const frente = x > 0.07 * u && z > 0.75 * u && z < 1.25 * u;
    return esc(frente ? mix(cm, cc, 0.55) : x < -0.06 * u ? mix(cm, ce, 0.5) : cm, g);
  };
  const chifreCor = (x, y, z) => { const t = Math.min(1, Math.max(0, (z / u - 1.5) / 0.3)); return t > 0.66 ? chifre[2] : t > 0.33 ? chifre[1] : chifre[0]; };
  const f = pose.f, a = f != null ? Math.sin(f * TAU) * 0.4 : 0;
  const P = (x, y, z) => [x * u, y * u, z * u];
  const pecas = [];
  const flutua = tipo === "limbo";
  // pernas de bicho (joelho pra frente, calcanhar pra trás), balançando ao andar
  if (!flutua && tipo !== "rainha") {
    [1, -1].forEach((s, i) => {
      const ang = i ? -a : a, gira = (zz) => (0.72 - zz) * Math.sin(ang), lev = f != null ? Math.max(0, Math.cos(f * TAU + (i ? Math.PI : 0))) * 0.08 : 0;
      const q = [[0, 0.72], [0.09, 0.44], [-0.05, 0.17], [0.09, 0.03]].map(([x, z], k) => P(x + gira(z), s * 0.1, z + (k ? lev : 0)));
      pecas.push(C(q, [0.08 * u, 0.06 * u, 0.045 * u, 0.04 * u], pele));
      pecas.push(par(C([q[3], [q[3][0] + 0.07 * u, s * 0.1 * u + 0.02 * u, q[3][2]]], [0.015 * u, 0.008 * u], chifre[2], 2)).slice(0, 1));
    });
  }
  // quadril, barriga, peito, pescoço e cabeça
  pecas.push(E(P(0, 0, 0.8), [0.13 * u, 0.16 * u, 0.11 * u], pele), E(P(0, 0, 0.94), [0.11 * u, 0.15 * u, 0.13 * u], pele), E(P(0.01, 0, 1.12), [0.15 * u, 0.21 * u, 0.2 * u], pele));
  pecas.push(C([P(0, 0, 1.26), P(0.02, 0, 1.36)], [0.065 * u, 0.06 * u], pele));
  pecas.push(E(P(0.02, 0, 1.44), [0.11 * u, 0.1 * u, 0.12 * u], pele), E(P(0.1, 0, 1.39), [0.065 * u, 0.075 * u, 0.055 * u], pele));
  pecas.push(par(E(P(0.11, 0.045, 1.46), [0.025 * u, 0.02 * u, 0.018 * u], luz(olho), 3)));      // olhos acesos
  pecas.push(E(P(0.15, 0, 1.36), [0.02 * u, 0.06 * u, 0.012 * u], rgb("#1a0406"), 2));            // boca
  pecas.push(par(C([P(0.15, 0.035, 1.37), P(0.155, 0.035, 1.33)], [0.01 * u, 0.004 * u], rgb("#f4ecd8"), 3))); // presas
  // chifres (o Púrpura tem dois pares)
  const chifres = (s, alto) => C([P(0, s * 0.07, 1.5 + alto), P(-0.03, s * 0.14, 1.62 + alto), P(-0.1, s * 0.17, 1.72 + alto), P(-0.15, s * 0.13, 1.82 + alto)], [0.04 * u, 0.03 * u, 0.02 * u, 0.008 * u], chifreCor, 1);
  pecas.push(chifres(1, 0), chifres(-1, 0));
  if (tipo === "purpura") pecas.push(C([P(0.04, 0.08, 1.46), P(0.02, 0.18, 1.5), P(-0.04, 0.24, 1.58)], [0.03 * u, 0.02 * u, 0.006 * u], chifreCor, 1), C([P(0.04, -0.08, 1.46), P(0.02, -0.18, 1.5), P(-0.04, -0.24, 1.58)], [0.03 * u, 0.02 * u, 0.006 * u], chifreCor, 1));
  // braços balançando ao contrário das pernas, com garras
  [1, -1].forEach((s, i) => {
    const ang = (i ? a : -a) * 0.8, g = (zz) => (1.22 - zz) * Math.sin(ang);
    const q = [[0, 1.22], [-0.03, 0.97], [0.04, 0.74]].map(([x, z]) => P(x + g(z), s * (0.25 + (1.22 - z) * 0.08), z));
    pecas.push(E(P(0, s * 0.23, 1.22), [0.08 * u, 0.08 * u, 0.08 * u], pele));
    pecas.push(C(q, [0.06 * u, 0.05 * u, 0.045 * u], pele));
    for (let k = -1; k <= 1; k++) pecas.push(C([q[2], [q[2][0] + 0.05 * u, q[2][1] + k * 0.025 * u, q[2][2] - 0.07 * u]], [0.015 * u, 0.005 * u], chifre[2], 2));
  });
  // cauda com ponta de lança
  const bal = f != null ? Math.sin(f * TAU * 0.5) * 0.12 : 0;
  if (!flutua) {
    const q = [P(-0.1, 0, 0.8), P(-0.35, bal * 0.5, 0.55), P(-0.55, bal, 0.35), P(-0.68, bal * 1.2, 0.42)];
    pecas.push(C(q, [0.05 * u, 0.035 * u, 0.025 * u, 0.015 * u], pele), E(q[3], [0.06 * u, 0.02 * u, 0.05 * u], pele));
  }
  // asas de morcego (evoluídos e chefes)
  if (d.evoluido || d.chefe) {
    const mem = (x, y, z) => esc(mix(ce, cm, 0.3), 0.85 + 0.2 * hash(Math.floor(y * 30 / u), Math.floor(z * 30 / u), 3));
    const abre = f != null ? 0.1 * Math.sin(f * TAU * 2) : 0;
    [1, -1].forEach((s) => {
      pecas.push(C([P(-0.08, s * 0.12, 1.22), P(-0.22, s * (0.42 + abre), 1.58), P(-0.3, s * (0.72 + abre), 1.42)], [0.03 * u, 0.025 * u, 0.012 * u], pele, 1));
      pecas.push(E(P(-0.2, s * (0.45 + abre), 1.32), [0.05 * u, 0.3 * u, 0.24 * u], mem));
      for (let k = 0; k < 3; k++) pecas.push(C([P(-0.22, s * (0.42 + abre), 1.58), P(-0.18 - k * 0.04, s * (0.3 + k * 0.18 + abre), 1.05 + k * 0.05)], [0.014 * u, 0.008 * u], pele, 1));
    });
  }
  // detalhes dos chefes
  if (tipo === "rei") { // capa vermelha e coroa
    const capa = (x, y, z) => (x > -0.06 * u ? null : esc(rgb("#6a0a0a"), 0.85 + 0.25 * hash(1, Math.floor(y * 30 / u), Math.floor(z * 30 / u))));
    pecas.push(C([P(-0.12, 0, 1.25), P(-0.22, 0, 0.05)], [0.24 * u, 0.42 * u], capa));
  }
  if (tipo === "rei" || tipo === "rainha") {
    for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU; pecas.push(C([P(0.02 + Math.cos(an) * 0.08, Math.sin(an) * 0.08, 1.53), P(0.02 + Math.cos(an) * 0.085, Math.sin(an) * 0.085, 1.62)], [0.022 * u, 0.008 * u], luz(rgb("#ffcf3a")), 2)); }
  }
  if (tipo === "rainha") { // vestido longo e cabelo caindo nas costas
    pecas.push(C([P(0, 0, 0.9), P(0, 0, 0.03)], [0.16 * u, 0.36 * u], (x, y, z) => esc(rgb("#5a0a30"), 0.85 + 0.25 * hash(Math.floor(x * 20 / u), Math.floor(y * 20 / u), Math.floor(z * 50 / u)))));
    pecas.push(C([P(-0.04, 0, 1.5), P(-0.12, 0, 1.25), P(-0.14, 0, 0.9)], [0.1 * u, 0.12 * u, 0.08 * u], rgb("#1a0410")));
  }
  if (tipo === "limbo") { // manto rasgado no lugar das pernas, e correntes
    pecas.push(C([P(0, 0, 0.95), P(0, 0, 0.12)], [0.16 * u, 0.32 * u], (x, y, z) => {
      if (z < (0.12 + 0.18 * hash(Math.floor(Math.atan2(y, x) * 6), 1, 2)) * u) return null; // barra rasgada
      return esc(rgb("#1a1a26"), 0.8 + 0.3 * hash(Math.floor(x * 30 / u), Math.floor(y * 30 / u), 5));
    }));
    for (let k = 0; k < 3; k++) pecas.push(C([P(0.1, -0.2, 0.92 + k * 0.1), P(0.16, 0, 0.98 + k * 0.1), P(0.1, 0.2, 0.92 + k * 0.1)], [0.016 * u, 0.016 * u, 0.016 * u], rgb("#8a8a96"), 2));
  }
  return montar(pecas, tam >= 4 ? 1 / 18 : tam >= 3 ? 1 / 24 : 1 / 32);
}

// ---------- golens ----------
const GOLENS = {
  golem: { B: ["#4a525e", "#7a8494", "#a8b4c4"], M: "#4a8a5a", E: "#7af0ff", R: "#4ad8ff" },
  golemPedra: { B: ["#4a3e34", "#7a6a5a", "#a89480"], M: "#6a5a4a", E: "#ffb040", R: "#ff8a2a" },
  golemCristal: { B: ["#2a6a8a", "#5ac0e0", "#c8f6ff"], M: "#d8a8ff", E: "#ffffff", R: "#f0c8ff", cristal: true },
  golemAreia: { B: ["#8a6434", "#c49a5a", "#ecd08e"], M: "#f4e2b0", E: "#ffd040", R: "#ffb830" },
};
function golem(nome, pose) {
  const g = GOLENS[nome], B = g.B.map(rgb), M = rgb(g.M), R = rgb(g.R);
  const f = pose.f, a = f != null ? Math.sin(f * TAU) * 0.22 : 0;
  const rocha = pedra(B, 26);
  // corpo de pedra: musgo (ou areia, ou cristal) por cima e runas acesas na frente do peito
  const corpo = (x, y, z) => {
    if (x > 0.3 && z > 1.0 && z < 1.6 && Math.abs(y) < 0.3) {
      const runa = (Math.abs(Math.sin(y * 18 + Math.floor(z * 6) * 1.7)) > 0.92 && Math.floor(z * 10) % 3 !== 0) || (Math.abs(y) < 0.025 && z > 1.15 && z < 1.5);
      if (runa) return luz(R);
    }
    if (z > 1.55 && hash(Math.floor(x * 14), Math.floor(y * 14), 1) < 0.55) return esc(M, 0.9 + 0.2 * hash(Math.floor(x * 40), Math.floor(y * 40), 2));
    const fenda = Math.abs(Math.sin(z * 9 + Math.sin(y * 7) * 0.8)) < 0.07;
    return fenda ? esc(B[0], 0.6) : rocha(x, y, z);
  };
  const pecas = [];
  // pernas grossas
  [1, -1].forEach((s, i) => {
    const an = i ? -a : a, lev = f != null ? Math.max(0, Math.cos(f * TAU + (i ? Math.PI : 0))) * 0.08 : 0;
    pecas.push(C([[Math.sin(an) * 0.1, s * 0.22, 0.75], [Math.sin(an) * 0.45, s * 0.24, 0.12 + lev]], [0.17, 0.15], corpo));
    pecas.push(E([Math.sin(an) * 0.45 + 0.04, s * 0.24, 0.08 + lev], [0.2, 0.15, 0.09], corpo));
  });
  // tronco (vários blocos de pedra), ombros, cabeça pequena e olhos acesos
  pecas.push(E([0, 0, 0.92], [0.24, 0.3, 0.24], corpo), E([0.02, 0, 1.33], [0.32, 0.44, 0.32], corpo), E([-0.04, 0, 1.6], [0.26, 0.4, 0.15], corpo));
  pecas.push(par(E([0, 0.6, 1.58], [0.2, 0.2, 0.18], corpo)));
  pecas.push(E([0.12, 0, 1.82], [0.15, 0.15, 0.13], corpo));
  pecas.push(par(E([0.25, 0.06, 1.84], [0.035, 0.03, 0.025], luz(rgb(g.E)), 3)));
  // braços enormes até perto do chão, balançando
  [1, -1].forEach((s, i) => {
    const an = (i ? a : -a) * 0.8;
    const q = [[0, s * 0.7, 1.5], [Math.sin(an) * 0.4 - 0.02, s * 0.8, 1.0], [Math.sin(an) * 0.8 + 0.08, s * 0.82, 0.45]];
    pecas.push(C(q, [0.15, 0.12, 0.12], corpo), E([q[2][0] + 0.02, q[2][1], q[2][2] - 0.08], [0.18, 0.15, 0.15], corpo));
  });
  if (g.cristal) for (let k = 0; k < 7; k++) { // pontas de cristal saindo dos ombros e das costas
    const s = k % 2 ? 1 : -1, y = s * (0.15 + (k * 0.11) % 0.5), x = -0.15 - (k % 3) * 0.08;
    pecas.push(C([[x, y, 1.6], [x - 0.08, y * 1.15, 1.95 + (k % 3) * 0.1]], [0.07, 0.01], luz(mix(M, [255, 255, 255], (k % 3) * 0.2)), 2));
  }
  return montar(pecas, 1 / 30);
}

// ---------- raposas e lobo gigante (espirituais) ----------
function raposa(hostil, pose) {
  const corpo = hostil ? ["#5a6a9a", "#8a9ad0", "#c0d0f0"] : ["#7ab8e0", "#b8e4ff", "#f0fbff"], olho = hostil ? "#ff3a5a" : "#3ac8ff";
  const o = {
    s: 1 / 48, base: corpo[1], barriga: corpo[2], costas: corpo[0], casco: "#1a2a4a", focinho: "#1a2a4a",
    corpo: { L: 0.5, ry: 0.1, rz: 0.11 }, pernas: 0.3, rPerna: [0.03, 0.018], passo: 0.1,
    pescoco: { len: 0.14, ang: 45, angBaixa: -40, r: [0.06, 0.05] }, cabeca: { len: 0.17, ang: -8, angBaixa: -70, r0: 0.055, r1: 0.022 },
    orelhas: { len: 0.1, r: 0.032, abre: 0.05, cor: corpo[0] },
    // cauda enorme e peluda com a ponta acesa
    cauda: (L, zc, rz, p) => {
      const bal = p.f != null ? Math.sin(p.f * TAU) * 0.05 : 0;
      const q = [[-L * 0.5, 0, zc + rz * 0.2], [-L * 0.75, bal * 0.5, zc + rz * 0.6], [-L * 1.0, bal, zc + rz * 0.9], [-L * 1.15, bal * 1.2, zc + rz * 1.5]];
      return C(q, [0.04, 0.075, 0.07, 0.035], (x, y, z) => (x < -L * 1.02 ? luz(rgb("#ffffff")) : esc(rgb(corpo[1]), 0.88 + 0.25 * hash(Math.floor(x * 60), Math.floor(y * 60), Math.floor(z * 60)))), 1);
    },
    extrasCabeca: (h0, h1) => [par(E([h0[0] + (h1[0] - h0[0]) * 0.2, 0.042, h0[2] + 0.02], [0.016, 0.012, 0.012], luz(rgb(olho)), 5))],
  };
  return quadrupede(o, pose);
}
function lobo(pose) {
  const o = {
    s: 1 / 32, base: "#a8c8e8", barriga: "#e0f0ff", costas: "#6a8ab0", casco: "#1a2a3a", focinho: "#1a2a3a",
    corpo: { L: 1.3, ry: 0.28, rz: 0.32 }, pernas: 0.78, rPerna: [0.075, 0.05], passo: 0.24,
    pescoco: { len: 0.34, ang: 32, angBaixa: -40, r: [0.22, 0.16] }, cabeca: { len: 0.46, ang: -14, angBaixa: -70, r0: 0.15, r1: 0.065 },
    orelhas: { len: 0.17, r: 0.055, abre: 0.1, cor: "#6a8ab0" },
    // juba felpuda no pescoço
    extrasCorpo: (zc) => [E([0.5, 0, zc + 0.18], [0.24, 0.3, 0.32], (x, y, z) => esc(rgb("#d8f0ff"), 0.82 + 0.3 * hash(Math.floor(x * 30), Math.floor(y * 30), Math.floor(z * 30))))],
    extrasCabeca: (h0, h1) => [par(E([h0[0] + (h1[0] - h0[0]) * 0.18, 0.11, h0[2] + 0.06], [0.03, 0.02, 0.02], luz(rgb("#7af0ff")), 5)),
      par(C([[h1[0] - 0.02, 0.04, h1[2] - 0.05], [h1[0] - 0.02, 0.04, h1[2] - 0.1]], [0.012, 0.005], rgb("#ffffff"), 3))],
    cauda: (L, zc, rz, p) => {
      const bal = p.f != null ? Math.sin(p.f * TAU) * 0.08 : 0;
      return C([[-L * 0.5, 0, zc + rz * 0.3], [-L * 0.7, bal * 0.5, zc], [-L * 0.82, bal, zc - rz * 0.9], [-L * 0.85, bal, zc - rz * 1.5]], [0.08, 0.12, 0.1, 0.04],
        (x, y, z) => esc(rgb(z < zc - rz * 1.1 ? "#ffffff" : "#a8c8e8"), 0.85 + 0.3 * hash(Math.floor(x * 40), Math.floor(y * 40), Math.floor(z * 40))), 1);
    },
  };
  return quadrupede(o, pose);
}

// ---------- serpente espiritual: bolas de tamanhos diferentes formam o corpo; a cabeça é à parte ----------
function gomo(r, faixa) {
  const A = rgb(faixa ? "#5ab8d0" : "#7ad8e8"), Bx = rgb("#c8f8ff");
  return montar([E([0, 0, 0], [r, r, r], (x, y, z) => (z < -r * 0.4 ? Bx : hash(Math.floor(x * 50), Math.floor(y * 50), Math.floor(z * 50)) < 0.12 ? luz(Bx) : A))], 1 / 32);
}
function cabecaSerpente() {
  const A = rgb("#3a98b8");
  return montar([E([0.05, 0, 0], [0.26, 0.19, 0.14], (x, y, z) => esc(A, 0.9 + 0.2 * hash(Math.floor(x * 40), Math.floor(y * 40), Math.floor(z * 40)))),
    par(E([0.15, 0.13, 0.08], [0.04, 0.03, 0.03], luz(rgb("#e8ffff")), 3)),
    par(C([[-0.12, 0.1, 0.1], [-0.3, 0.16, 0.22]], [0.035, 0.008], luz(rgb("#c8f8ff")), 2)),
    E([0.3, 0, -0.04], [0.02, 0.1, 0.012], rgb("#0a2030"), 2)], 1 / 32);
}

// ---------- fantasmas: o próprio desenho da criatura "inflado" em 3D (mais grosso no meio, fino na borda),
// azulado, com um rabinho de névoa no lugar dos pés e alguns pontinhos acesos ----------
function fantasma(canvas) {
  const W = canvas.width, H = canvas.height, px = canvas.getContext("2d").getImageData(0, 0, W, H).data;
  const a = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? px[(y * W + x) * 4 + 3] > 40 : false);
  // distância de cada pixel até a borda do desenho (para saber a grossura)
  const dist = new Float32Array(W * H).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y)) dist[y * W + x] = 999;
  for (let passo = 0; passo < 2; passo++) for (let y0 = 0; y0 < H; y0++) for (let x0 = 0; x0 < W; x0++) {
    const x = passo ? W - 1 - x0 : x0, y = passo ? H - 1 - y0 : y0, o = y * W + x;
    if (!dist[o]) continue;
    const v = (xx, yy) => (a(xx, yy) ? dist[yy * W + xx] : 0);
    const d = passo ? Math.min(v(x + 1, y), v(x, y + 1)) + 1 : Math.min(v(x - 1, y), v(x, y - 1)) + 1;
    dist[o] = Math.min(dist[o], d);
  }
  // onde o desenho termina embaixo (o rabinho começa ali)
  let fundo = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y)) fundo = y;
  const P = 1.4 / H, Hm = (fundo + 1) * P, D = H * 0.2, RABO = Math.round(H * 0.16);
  return modelo(P, -W * P / 2, W * P / 2, -0.3, 0.3, 0, Hm + RABO * P, (x, y, z) => {
    const i = W - 1 - Math.floor(x / P + W / 2), j = Math.floor((Hm + RABO * P - z) / P); // o desenho olha pra esquerda: vira
    let rabo = 0, jj = j;
    if (j > fundo) { // rabinho de névoa: estica o pé pra baixo, cada vez mais fino e ondulado
      rabo = (j - fundo) / RABO; jj = fundo;
      while (jj > 0 && !a(i, jj)) jj--;
      if (rabo > 0.4 + 0.6 * Math.abs(Math.sin(i * 0.7))) return null;
    }
    if (i < 0 || i >= W || !a(i, jj)) return null;
    const meia = Math.sqrt(Math.min(dist[jj * W + i], D) / D) * 0.2 * (1 - rabo * 0.6);
    if (Math.abs(y) > meia + P * 0.5) return null;
    const o = (jj * W + i) * 4;
    if (hash(Math.floor(x * 30), Math.floor(y * 30), Math.floor(z * 30)) < 0.025) return luz([235, 250, 255]);
    // as cores da própria criatura, desbotadas para o azul-espírito
    return mix([px[o], px[o + 1], px[o + 2]], [176, 228, 255], 0.42 + rabo * 0.4);
  });
}

// ---------- papagaios da selva ----------
function papagaio(cor, asa) {
  const [c0, c1, c2] = cor.map(rgb), ang = [0.6, 0, -0.5][asa];
  const asaP = (s) => C([[0, s * 0.03, 0.01], [-0.03, s * 0.12, Math.sin(ang) * 0.08], [-0.07, s * 0.2, Math.sin(ang) * 0.13]], [0.03, 0.028, 0.012], (x, y, z) => (Math.abs(y) > 0.12 ? c2 : c1), 1);
  return montar([E([0, 0, 0], [0.08, 0.04, 0.04], c0), E([0.07, 0, 0.02], [0.035, 0.032, 0.035], c0), C([[0.1, 0, 0.02], [0.125, 0, 0.0]], [0.016, 0.006], rgb("#2a2a2a"), 1),
    olhos(0.085, 0.026, 0.035, 0.008), asaP(1), asaP(-1), C([[-0.07, 0, 0], [-0.22, 0, -0.01]], [0.02, 0.012], c2)], 1 / 64);
}

// ---------- a classe (mesma ideia do Bichos3D: monta aos poucos, nada trava) ----------
const POSES = { p: { f: null }, u: { f: null, uiva: true } };
for (let i = 0; i < 4; i++) POSES["a" + i] = { f: i / 4 };
export function montarSer(nome, pose) {
  const p = POSES[pose] || POSES.p;
  if (INFO[nome]) return demonio(nome, p);
  if (GOLENS[nome]) return golem(nome, p);
  if (nome === "raposa" || nome === "raposaHostil") return raposa(nome === "raposaHostil", p);
  if (nome === "lobo") return lobo(p);
  return null;
}
export const SERES_3D = new Set(["raposa", "raposaHostil", "lobo", ...Object.keys(GOLENS), ...Object.keys(INFO)]);
export class Seres3D {
  constructor() {
    this.modelos = new Map(); this.retratos = new Retratos(encomendar); this.fila = []; this.rodando = false;
  }
  preparar() { // os modelos em 3D só são montados quando alguém entra na primeira pessoa: em 2D não pesam nada
    if (this.preparado) return;
    this.preparado = true;
    for (const n of SERES_3D) for (const p of ["p", "a0", "a1", "a2", "a3"]) this.modelo(n, p);
    this.modelo("lobo", "u");
  }
  pedir(chave, fazer) {
    const m = this.modelos.get(chave);
    if (m !== undefined) return m;
    this.modelos.set(chave, undefined);
    if (!this.fila.some(([k]) => k === chave)) { this.fila.push([chave, fazer]); this.rodar(); }
    return null;
  }
  modelo(nome, pose = "p") {
    const chave = nome + ":" + pose, m = this.modelos.get(chave);
    if (m !== undefined) return m;
    if (this.modelos.has(chave)) return null; // já encomendado
    this.modelos.set(chave, undefined);
    encomendar("ser", [nome, pose], (r) => this.modelos.set(chave, r), () => { this.fila.push([chave, () => montarSer(nome, pose)]); this.rodar(); });
    return null;
  }
  fantasma(esp, desenho) { return this.pedir("fant:" + esp, () => fantasma(desenho())); } // um por espécie de criatura
  gomo(i) { return this.pedir("gomo" + i, () => gomo(0.22 - (i >> 1) * 0.04, i % 2)); } // 0..7: 4 tamanhos x 2 faixas
  cabecaSerpente() { return this.pedir("cabSerp", cabecaSerpente); }
  papagaio(cor, asa) { return this.pedir("pap" + cor.join() + asa, () => papagaio(cor, asa)); }
  rodar() {
    if (this.rodando) return;
    this.rodando = true;
    const passo = () => {
      const ate = performance.now() + 8;
      while (this.fila.length && performance.now() < ate) {
        const [chave, f] = this.fila.shift();
        let m = null;
        try { m = f(); } catch (e) { console.warn("ser", chave, e); }
        this.modelos.set(chave, m);
      }
      if (this.fila.length) agendar(); else this.rodando = false;
    };
    const agendar = () => (window.requestIdleCallback ? requestIdleCallback(passo, { timeout: 250 }) : setTimeout(passo, 30));
    agendar();
  }
  // visão de cima: o modelo de lado, do tamanho parecido com o desenho antigo
  topo(nome, pose, antigo) {
    const poses = ["p", "a0", "a1", "a2", "a3"];
    if (nome === "lobo") poses.push("u");
    return this.retratos.pegar("ser", nome, pose, poses, (p) => [nome, p], { antigo: antigo && [antigo.w, antigo.h], textura: GOLENS[nome] ? "pedra" : INFO[nome] ? "liso" : "pelo" }, montarSer);
  }
}
