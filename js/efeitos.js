// Efeitos dos golpes na batalha: cada golpe tem a sua animação em pixel art, desenhada num
// canvas por cima da arena (320×176, ampliado 3×, o mesmo espaço do cenário).
// Jato d'Água sai como um jato de verdade, Brasa joga bolas de fogo, Trovão cai do céu...

import { aj } from "./ajustes.js";
import { PE_INIMIGO, PE_JOGADOR } from "./cenarios.js";

const W = 320, H = 176;
export const CENTRO = { inimigo: { x: PE_INIMIGO.x, y: PE_INIMIGO.y - 16 }, jogador: { x: PE_JOGADOR.x + 4, y: PE_JOGADOR.y - 20 } };
const PE = { inimigo: PE_INIMIGO, jogador: PE_JOGADOR };

const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fase = (k, a, b) => lim((k - a) / (b - a)); // 0→1 entre a e b
const mist = (a, b, t) => a + (b - a) * t;
function ret(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
function bola(g, x, y, r, c) {
  g.fillStyle = c;
  const R = Math.max(0.5, r);
  for (let dy = -Math.ceil(R); dy <= Math.ceil(R); dy++) {
    const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy)));
    if (w > 0 || Math.abs(dy) < R) g.fillRect(Math.round(x - w), Math.round(y + dy), Math.max(1, w * 2), 1);
  }
}
function linha(g, x0, y0, x1, y1, larg, c) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) { const t = i / n; g.fillRect(Math.round(x0 + (x1 - x0) * t - larg / 2), Math.round(y0 + (y1 - y0) * t - larg / 2), Math.max(1, Math.round(larg)), Math.max(1, Math.round(larg))); }
}
function zigue(g, x0, y0, x1, y1, passos, amp, rnd, c, c2) { // raio em zigue-zague
  let px = x0, py = y0;
  for (let i = 1; i <= passos; i++) {
    const t = i / passos, j = i === passos ? 0 : (rnd() - 0.5) * amp;
    const nx = mist(x0, x1, t) + j * ((y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1)), ny = mist(y0, y1, t) - j * ((x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1));
    if (c2) linha(g, px, py, nx, ny, 3, c2);
    linha(g, px, py, nx, ny, 1, c);
    px = nx; py = ny;
  }
}
// estouro de impacto: raios saindo do ponto
function impacto(g, P, t, c1 = "#ffffff", c2 = "#ffe066", tam = 1) {
  if (t <= 0 || t >= 1) return;
  const r0 = 3 + t * 10 * tam, r1 = r0 + 5 * tam * (1 - t);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    linha(g, P.x + Math.cos(a) * r0, P.y + Math.sin(a) * r0, P.x + Math.cos(a) * r1, P.y + Math.sin(a) * r1, i % 2 ? 1 : 2, i % 2 ? c2 : c1);
  }
  if (t < 0.3) bola(g, P.x, P.y, 4 * tam * (1 - t / 0.3), c1);
}
function respingo(g, P, t, cores, n = 10, forca = 18) {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.1 + 0.8 * (i / (n - 1))), v = forca * (0.6 + ((i * 37) % 10) / 25);
    ret(g, P.x + Math.cos(a) * v * t, P.y + Math.sin(a) * v * t + 30 * t * t, 2, 2, cores[i % cores.length]);
  }
}
function pedra(g, x, y, r, sombra = "#4a3a30", cor = "#8a7462", luz = "#b8a088") {
  bola(g, x, y, r + 1, "#2a2018"); bola(g, x, y, r, sombra); bola(g, x - r * 0.25, y - r * 0.25, r * 0.7, cor); ret(g, x - r * 0.5, y - r * 0.6, Math.max(1, r * 0.4), 1, luz);
}
function floco(g, x, y, c = "#ffffff") { ret(g, x, y - 1, 1, 3, c); ret(g, x - 1, y, 3, 1, c); }
function gotaFogo(g, x, y, r) { bola(g, x, y, r + 1, "#c8321a"); bola(g, x, y, r, "#ff8a22"); bola(g, x - r * 0.2, y - r * 0.2, r * 0.55, "#ffe45c"); }
function folha(g, x, y, ang, c = "#5ac04a", c2 = "#2e7a2e", tam = 3) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for (let i = -tam; i <= tam; i++) { const w = tam * 0.55 * (1 - Math.abs(i) / (tam + 1)); ret(g, x + dx * i - dy * w, y + dy * i + dx * w, 1, 1, c2); ret(g, x + dx * i, y + dy * i, 1, 1, c); ret(g, x + dx * i + dy * w, y + dy * i - dx * w, 1, 1, c); }
}
function gerador(seed) { let s = seed >>> 0 || 7; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const curva = (A, B, t, alto) => ({ x: mist(A.x, B.x, t), y: mist(A.y, B.y, t) - Math.sin(Math.PI * t) * alto });

// Cada efeito: dur (s), fisico (o bicho avança até o outro), treme (tremor da tela) e f(g, k, A, B, x)
// k vai de 0 a 1; A = quem ataca, B = quem recebe; x = extras (seed, pés, lados).
export const EFEITOS = {
  investida: { dur: 0.6, fisico: 1, f(g, k, A, B) { impacto(g, B, fase(k, 0.35, 0.85)); } },
  arranhao: {
    dur: 0.7, fisico: 0.5,
    f(g, k, A, B) {
      for (let i = 0; i < 3; i++) {
        const t = fase(k, 0.3 + i * 0.1, 0.45 + i * 0.1), some = fase(k, 0.7, 1);
        if (t <= 0 || some >= 1) continue;
        const x0 = B.x - 12 + i * 7, y0 = B.y - 13, x1 = B.x - 4 + i * 7, y1 = B.y + 11;
        linha(g, x0, y0, mist(x0, x1, t), mist(y0, y1, t), 3, "#c8203a");
        linha(g, x0, y0, mist(x0, x1, t), mist(y0, y1, t), 1, "#ffffff");
      }
    },
  },
  mordida: {
    dur: 0.75, fisico: 0.6,
    f(g, k, A, B) {
      const p = fase(k, 0.25, 0.55), sai = fase(k, 0.75, 1);
      if (sai >= 1) return;
      const ab = 15 - p * 11;
      for (const [s, y] of [[1, B.y - ab], [-1, B.y + ab]]) {
        ret(g, B.x - 14, y - s * 3, 28, 3, "#3a1a20");
        for (let i = 0; i < 6; i++) {
          const x = B.x - 13 + i * 5;
          for (let h = 0; h < 5; h++) ret(g, x + h * 0.4, y + s * h, 4 - h * 0.8, 1, h === 0 ? "#3a1a20" : "#ffffff");
        }
      }
      if (p >= 1) impacto(g, B, fase(k, 0.55, 0.9), "#ffffff", "#ff6a6a");
    },
  },
  golpe_corpo: { dur: 0.75, fisico: 1.3, treme: [0.4, 0.7, 3], f(g, k, A, B) { impacto(g, B, fase(k, 0.38, 0.9), "#ffffff", "#ffb040", 1.8); } },

  brasa: {
    dur: 0.95,
    f(g, k, A, B) {
      for (let i = 0; i < 4; i++) {
        const t = fase(k, i * 0.1, 0.45 + i * 0.1);
        if (t > 0 && t < 1) {
          const p = curva(A, B, t, 18 + i * 4);
          for (let r = 1; r <= 3; r++) { const q = curva(A, B, Math.max(0, t - r * 0.04), 18 + i * 4); ret(g, q.x, q.y, 1, 1, r === 1 ? "#ffb040" : "#c8321a"); }
          gotaFogo(g, p.x, p.y, 2.5);
        }
        const bateu = fase(k, 0.45 + i * 0.1, 0.62 + i * 0.1);
        if (bateu > 0 && bateu < 1) { bola(g, B.x + (i - 1.5) * 5, B.y + (i % 2) * 4, 5 * (1 - bateu), "#ff8a22"); }
      }
    },
  },
  lanca_chamas: {
    dur: 1.25,
    f(g, k, A, B, x) {
      const cabeca = fase(k, 0.05, 0.35), fim = fase(k, 0.7, 0.95);
      for (let j = 0; j < 46; j++) {
        const t = ((j / 46) + k * 2.2) % 1;
        if (t > cabeca || t < fim) continue;
        const r = x.rnd() - 0.5, p = { x: mist(A.x, B.x, t), y: mist(A.y, B.y, t) + r * 8 * t };
        gotaFogo(g, p.x, p.y, 1 + t * 3);
      }
      const arde = fase(k, 0.35, 1);
      if (arde > 0 && arde < 1) for (let i = 0; i < 5; i++) { const h = (6 + ((i * 5 + Math.floor(k * 20)) % 5) * 2) * (1 - arde * 0.6); labareda(g, B.x - 12 + i * 6, B.y + 14, h); }
    },
  },
  erupcao: {
    dur: 1.4, treme: [0.35, 1, 3],
    f(g, k, A, B, x) {
      const P = x.peB, brilho = fase(k, 0, 0.35);
      if (k < 0.45) { g.globalAlpha = 0.4 + 0.4 * Math.sin(k * 60); bola(g, P.x, P.y, 6 + brilho * 16, "#ff6a1a"); g.globalAlpha = 1; }
      const sobe = fase(k, 0.35, 0.6), desce = fase(k, 0.8, 1);
      for (let i = -1; i <= 1; i++) {
        const h = 46 * sobe * (1 - desce) * (i ? 0.75 : 1);
        if (h < 1) continue;
        ret(g, P.x + i * 13 - 4, P.y - h, 8, h, "#c8321a"); ret(g, P.x + i * 13 - 2, P.y - h, 4, h, "#ff8a22"); ret(g, P.x + i * 13 - 1, P.y - h, 2, h, "#ffe45c");
        bola(g, P.x + i * 13, P.y - h, 5, "#ff8a22");
      }
      const voo = fase(k, 0.45, 1);
      if (voo > 0 && voo < 1) for (let i = 0; i < 6; i++) { const vx = (i - 2.5) * 9, vy = -50 - (i % 3) * 10; pedra(g, P.x + vx * voo, P.y + vy * voo + 90 * voo * voo, 2, "#3a1a10", "#8a2a10", "#ff6a1a"); }
    },
  },

  jato_agua: {
    dur: 1,
    f(g, k, A, B, x) {
      const cabeca = fase(k, 0.05, 0.4), rabo = fase(k, 0.55, 0.85);
      if (cabeca > rabo) {
        const n = 40;
        for (let i = 0; i <= n; i++) {
          const t = mist(rabo, cabeca, i / n), ond = Math.sin(t * 20 - k * 40) * 1.2;
          const px = mist(A.x, B.x, t), py = mist(A.y, B.y, t) + ond;
          bola(g, px, py, 3.4, "#2f6cc4"); bola(g, px, py - 0.5, 2.2, "#6ab8f4"); ret(g, px, py - 1, 1, 1, "#ffffff");
        }
        for (let i = 0; i < 6; i++) { const t = mist(rabo, cabeca, x.rnd()); ret(g, mist(A.x, B.x, t) + (x.rnd() - 0.5) * 6, mist(A.y, B.y, t) + (x.rnd() - 0.5) * 8, 1, 1, "#bfeaff"); }
      }
      respingo(g, B, fase(k, 0.38, 0.95), ["#ffffff", "#6ab8f4", "#2f6cc4"], 12);
    },
  },
  onda: {
    dur: 1.3,
    f(g, k, A, B, x) {
      const t = fase(k, 0.05, 0.75), quebra = fase(k, 0.7, 1);
      const pa = x.peA, pb = x.peB, px = mist(pa.x, pb.x, t), py = mist(pa.y, pb.y, t), alt = 30 * (1 - quebra * 0.8);
      const dir = Math.sign(pb.x - pa.x) || 1;
      g.globalAlpha = 1 - quebra * 0.7;
      for (let i = -22; i <= 22; i++) {
        const h = alt * Math.cos((i / 22) * Math.PI / 2) * (1 + Math.sin(k * 30 + i * 0.4) * 0.05);
        const xx = px + i * dir * 0.9;
        ret(g, xx, py - h, 2, h, i % 3 ? "#2f6cc4" : "#3a7ad0");
        ret(g, xx, py - h, 2, Math.max(1, h * 0.25), "#6ab8f4");
        if (i > 4) ret(g, xx + dir * 2, py - h - 1, 2, 2, "#ffffff");
      }
      g.globalAlpha = 1;
      respingo(g, B, quebra, ["#ffffff", "#6ab8f4"], 14, 24);
    },
  },
  hidro_bomba: {
    dur: 1.2, treme: [0.35, 0.8, 2],
    f(g, k, A, B, x) {
      const cabeca = fase(k, 0.05, 0.3), rabo = fase(k, 0.65, 0.9);
      if (cabeca > rabo) {
        for (let i = 0; i <= 60; i++) {
          const t = mist(rabo, cabeca, i / 60), px = mist(A.x, B.x, t), py = mist(A.y, B.y, t) + Math.sin(t * 30 - k * 50) * 1.5;
          bola(g, px, py, 5.5, "#1d3f8a"); bola(g, px, py, 4, "#2f6cc4"); bola(g, px, py - 1, 2, "#8ad0ff"); ret(g, px, py - 2, 2, 1, "#ffffff");
        }
      }
      respingo(g, B, fase(k, 0.3, 1), ["#ffffff", "#8ad0ff", "#2f6cc4"], 20, 30);
      if (k > 0.3 && k < 0.7) bola(g, B.x, B.y, 9 + Math.sin(k * 50) * 2, "#bfeaff");
    },
  },

  chicote_vinha: {
    dur: 0.95,
    f(g, k, A, B) {
      const ext = fase(k, 0.05, 0.45), rec = fase(k, 0.65, 1), t1 = ext * (1 - rec);
      const C = { x: (A.x + B.x) / 2, y: Math.min(A.y, B.y) - 34 };
      let px = A.x, py = A.y;
      for (let i = 1; i <= 30; i++) {
        const t = (i / 30) * t1, x = (1 - t) ** 2 * A.x + 2 * (1 - t) * t * C.x + t * t * B.x, y = (1 - t) ** 2 * A.y + 2 * (1 - t) * t * C.y + t * t * B.y;
        linha(g, px, py, x, y, 3, "#2e6a20"); linha(g, px, py, x, y, 1, "#6ac04a");
        if (i % 6 === 3) folha(g, x, y - 2, i, "#7ad05a", "#2e6a20");
        px = x; py = y;
      }
      impacto(g, B, fase(k, 0.45, 0.8), "#d8ffb0", "#6ac04a");
    },
  },
  folha_navalha: {
    dur: 1,
    f(g, k, A, B) {
      for (let i = 0; i < 6; i++) {
        const t = fase(k, i * 0.07, 0.5 + i * 0.07);
        if (t <= 0 || t >= 1) continue;
        const p = curva(A, B, t, (i % 2 ? 1 : -1) * (8 + i * 3));
        folha(g, p.x, p.y, k * 30 + i, "#8ae05a", "#2e7a2e", 5);
      }
      for (let i = 0; i < 4; i++) { const t = fase(k, 0.5 + i * 0.08, 0.7 + i * 0.08); if (t > 0 && t < 1) linha(g, B.x - 10 + i * 6, B.y - 8 + i * 3, B.x - 2 + i * 6, B.y - 12 + i * 3, 1, "#ffffff"); }
    },
  },
  raio_solar: {
    dur: 1.6,
    f(g, k, A, B, x) {
      const junta = fase(k, 0, 0.5);
      if (k < 0.55) {
        for (let i = 0; i < 14; i++) { const a = i * 2.4 + k * 4, d = 30 * (1 - ((junta + i / 14) % 1)); ret(g, A.x + Math.cos(a) * d, A.y + Math.sin(a) * d, 1, 1, "#fff6a0"); }
        bola(g, A.x, A.y, 2 + junta * 6, "#ffe45c"); bola(g, A.x, A.y, 1 + junta * 3, "#ffffff");
      }
      const feixe = fase(k, 0.5, 0.62), some = fase(k, 0.85, 1);
      if (feixe > 0 && some < 1) {
        const larg = 9 * (1 - some) * (0.85 + Math.sin(k * 80) * 0.15), fim = { x: mist(A.x, B.x, feixe), y: mist(A.y, B.y, feixe) };
        linha(g, A.x, A.y, fim.x, fim.y, larg + 4, "#ffb020"); linha(g, A.x, A.y, fim.x, fim.y, larg, "#ffe45c"); linha(g, A.x, A.y, fim.x, fim.y, larg * 0.4, "#ffffff");
        if (feixe >= 1) bola(g, B.x, B.y, 8 + Math.sin(k * 60) * 2, "#fffbe0");
      }
      if (k > 0.5 && k < 0.65) { g.globalAlpha = 0.25; ret(g, 0, 0, W, H, "#fff6c0"); g.globalAlpha = 1; }
    },
  },

  choque: {
    dur: 0.8,
    f(g, k, A, B, x) {
      const t = fase(k, 0.1, 0.9);
      if (t <= 0 || t >= 1) return;
      if (Math.floor(k * 20) % 2) { g.globalAlpha = 0.35; bola(g, B.x, B.y, 13, "#fff6a0"); g.globalAlpha = 1; }
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + Math.floor(k * 12); zigue(g, B.x + Math.cos(a) * 16, B.y + Math.sin(a) * 14, B.x, B.y, 4, 7, x.rnd, "#ffffff", "#f2c81f"); }
    },
  },
  faisca: {
    dur: 1,
    f(g, k, A, B, x) {
      const t = fase(k, 0.05, 0.55);
      if (t > 0 && t < 1) {
        const p = curva(A, B, t, 10);
        bola(g, p.x, p.y, 5, "#f2c81f"); bola(g, p.x, p.y, 3, "#fff6a0"); ret(g, p.x - 1, p.y - 1, 2, 2, "#ffffff");
        for (let i = 0; i < 3; i++) { const a = x.rnd() * 6.3; zigue(g, p.x, p.y, p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10, 3, 4, x.rnd, "#ffffff", "#5ae0ff"); }
      }
      const b = fase(k, 0.55, 1);
      if (b > 0 && b < 1) for (let i = 0; i < 6; i++) { const a = i * 1.05; zigue(g, B.x, B.y, B.x + Math.cos(a) * (8 + b * 16), B.y + Math.sin(a) * (8 + b * 14), 3, 5, x.rnd, "#ffffff", "#f2c81f"); }
    },
  },
  trovao: {
    dur: 1.2, treme: [0.4, 0.75, 2],
    f(g, k, A, B, x) {
      if (k < 0.85) { g.globalAlpha = 0.35 * fase(k, 0, 0.3); ret(g, 0, 0, W, H, "#0a0a20"); g.globalAlpha = 1; }
      const cai = fase(k, 0.35, 0.42);
      if (k > 0.35 && k < 0.8) {
        const r = gerador(x.seed + Math.floor(k * 12));
        zigue(g, B.x + 12, 0, B.x, mist(0, B.y + 8, cai), 9, 14, r, "#ffffff", "#9ad8ff");
        zigue(g, B.x - 6, 0, B.x, mist(0, B.y + 8, cai), 7, 12, r, "#ffffff", "#f2c81f");
      }
      if (k > 0.4 && k < 0.5) { g.globalAlpha = 0.6; ret(g, 0, 0, W, H, "#ffffff"); g.globalAlpha = 1; }
      impacto(g, B, fase(k, 0.42, 0.95), "#ffffff", "#f2c81f", 1.6);
    },
  },

  pedrada: {
    dur: 1,
    f(g, k, A, B) {
      for (let i = 0; i < 3; i++) {
        const t = fase(k, i * 0.12, 0.5 + i * 0.12);
        if (t > 0 && t < 1) { const p = curva(A, B, t, 26); pedra(g, p.x + i * 3, p.y, 3 - i * 0.5); }
        const poeira = fase(k, 0.5 + i * 0.12, 0.8 + i * 0.12);
        if (poeira > 0 && poeira < 1) { g.globalAlpha = 1 - poeira; bola(g, B.x + i * 4 - 4, B.y + 2, 3 + poeira * 7, "#b8a888"); g.globalAlpha = 1; }
      }
    },
  },
  deslizamento: {
    dur: 1.3, treme: [0.35, 1, 2],
    f(g, k, A, B, x) {
      for (let i = 0; i < 9; i++) {
        const t = fase(k, i * 0.06, 0.4 + i * 0.06), xx = B.x - 20 + ((i * 13) % 40), r = 2 + (i % 3);
        if (t > 0 && t < 1) pedra(g, xx, mist(-10, B.y + 6 - (i % 3) * 3, t * t), r);
        else if (t >= 1) pedra(g, xx, B.y + 6 - (i % 3) * 3 + 4 * fase(k, 0.85, 1), r);
      }
      const p = fase(k, 0.4, 1);
      if (p > 0 && p < 1) { g.globalAlpha = 0.6 * (1 - p); for (let i = 0; i < 4; i++) bola(g, B.x - 18 + i * 12, B.y + 10, 5 + p * 8, "#a89878"); g.globalAlpha = 1; }
    },
  },
  terremoto: {
    dur: 1.5, treme: [0.05, 0.95, 4],
    f(g, k, A, B, x) {
      const P = x.peB, t = fase(k, 0.1, 0.6);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.05 + i * 0.22), comp = 34 * t;
        let px = P.x, py = P.y;
        for (let s = 1; s <= 6; s++) { const nx = P.x + Math.cos(a) * comp * (s / 6) * 1.6, ny = P.y + Math.sin(a) * comp * (s / 6) * 0.35 + ((s * 7 + i) % 3) - 1; linha(g, px, py, nx, ny, 2, "#2a1a10"); px = nx; py = ny; }
      }
      const p = fase(k, 0.2, 1);
      if (p > 0 && p < 1) { g.globalAlpha = 0.55 * (1 - p); for (let i = 0; i < 6; i++) bola(g, P.x - 30 + i * 12, P.y - p * 10, 4 + p * 7, "#9a8a6a"); g.globalAlpha = 1; }
      for (let i = 0; i < 4; i++) { const b = Math.abs(Math.sin(k * 14 + i)) * 10; pedra(g, P.x - 24 + i * 16, P.y - b, 1.5); }
    },
  },

  vento_gelado: {
    dur: 1.1,
    f(g, k, A, B, x) {
      const dir = Math.sign(B.x - A.x) || 1, ang = Math.atan2(B.y - A.y, B.x - A.x);
      for (let i = 0; i < 18; i++) {
        const t = (i / 18 + k * 1.6) % 1, vida = fase(k, 0, 0.2) * (1 - fase(k, 0.8, 1));
        if (vida <= 0) continue;
        const off = ((i * 37) % 30) - 15, px = mist(A.x, B.x, t) - Math.sin(ang) * off, py = mist(A.y, B.y, t) + Math.cos(ang) * off;
        g.globalAlpha = vida;
        if (i % 3) linha(g, px, py, px - dir * 10 * Math.cos(ang) * dir, py - 10 * Math.sin(ang), 1, "#cfeefc");
        else floco(g, px, py);
        g.globalAlpha = 1;
      }
      gelo(g, B, fase(k, 0.6, 0.9), 0.6);
    },
  },
  raio_gelo: {
    dur: 1.2,
    f(g, k, A, B, x) {
      const cab = fase(k, 0.05, 0.35), some = fase(k, 0.7, 0.9);
      if (cab > 0 && some < 1) {
        const fim = { x: mist(A.x, B.x, cab), y: mist(A.y, B.y, cab) };
        linha(g, A.x, A.y, fim.x, fim.y, 5 * (1 - some), "#5ac8f0"); linha(g, A.x, A.y, fim.x, fim.y, 2 * (1 - some), "#ffffff");
        for (let i = 0; i < 6; i++) { const t = ((i / 6) + k * 3) % 1; if (t < cab) floco(g, mist(A.x, B.x, t), mist(A.y, B.y, t) + Math.sin(i * 3 + k * 20) * 4); }
      }
      gelo(g, B, fase(k, 0.35, 0.7), 1);
    },
  },
  nevasca: {
    dur: 1.6,
    f(g, k, A, B, x) {
      const v = fase(k, 0, 0.2) * (1 - fase(k, 0.85, 1));
      g.globalAlpha = 0.3 * v; ret(g, 0, 0, W, H, "#e8f6ff"); g.globalAlpha = 1;
      const dir = Math.sign(B.x - A.x) || 1;
      for (let i = 0; i < 90; i++) {
        const sx = (i * 53) % W, sy = (i * 97) % H, t = k * (160 + (i % 5) * 30);
        const xx = ((sx + dir * t) % W + W) % W, yy = (sy + t * 0.5) % H;
        if (v > 0) { g.globalAlpha = v; if (i % 4) ret(g, xx, yy, i % 3 ? 1 : 2, 1, "#ffffff"); else floco(g, xx, yy); g.globalAlpha = 1; }
      }
      gelo(g, B, fase(k, 0.45, 0.85), 1.3);
    },
  },
};

function labareda(g, x, yb, h) {
  for (const [cor, s] of [["#c8321a", 1], ["#ff8a22", 0.66], ["#ffe05a", 0.33]]) {
    const hh = h * (0.4 + 0.6 * s), w = Math.max(1, h * 0.3 * s);
    for (let k = 0; k < hh; k++) { const f = k / hh, ww = w * (1 - f * f); ret(g, x - ww, yb - k, Math.max(1, ww * 2), 1, cor); }
  }
}
function gelo(g, B, t, tam) { // cristais de gelo crescendo em volta de quem recebeu
  if (t <= 0) return;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * (0.1 + i * 0.16), h = (6 + (i % 3) * 3) * tam * t, x = B.x + Math.cos(a) * 12, y = B.y + 14 + Math.sin(a) * 4;
    g.fillStyle = "#8ad8f0"; g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + Math.cos(a + Math.PI / 2) * 0, y - h); g.lineTo(x + 2, y); g.fill();
    ret(g, x - 1, y - h * 0.7, 1, h * 0.6, "#ffffff");
  }
}


// ---------- Parte 13: a Investida de cada criatura ----------
// O bicho avança envolto no próprio poder: um rastro da cor dele, e no impacto o que é dele
// (fogo, água, folhas, faíscas, pedras, gelo, areia...). Cada espécie tem o seu jeito.
const AURA_TIPO = {
  fogo: { cores: ["#ffe45c", "#ff8a22", "#c8321a"], estilo: "fogo" },
  agua: { cores: ["#e0f4ff", "#6ab8ff", "#2a6ad8"], estilo: "agua" },
  gelo: { cores: ["#ffffff", "#bff0ff", "#6ac8e8"], estilo: "gelo" },
  planta: { cores: ["#c8f07a", "#5ac04a", "#2e7a2e"], estilo: "planta" },
  eletrico: { cores: ["#ffffff", "#fff27a", "#f2c81f"], estilo: "eletrico" },
  terra: { cores: ["#d8c0a0", "#8c7a66", "#4a3a30"], estilo: "terra" },
  normal: { cores: ["#ffffff", "#e8e0d0", "#a88a6a"], estilo: "normal" },
};
const AURA_ESPECIE = { // ajustes de cada espécie (o resto vem do tipo)
  lavareco: { cores: ["#ffd040", "#ff5a1f", "#8a1a08"], extra: "lava" },
  vulcanor: { cores: ["#ffd040", "#ff3a10", "#5a0a04"], extra: "lava", tam: 1.4 },
  magmordo: { cores: ["#ffb040", "#c8321a", "#3a0e06"], extra: "lava", tam: 1.4 },
  cinzarion: { cores: ["#fff0a0", "#ff9d3c", "#6a5a54"], extra: "cinza", tam: 1.3 },
  fornalhao: { tam: 1.2 },
  abissauro: { cores: ["#8ab0ff", "#2a4ab0", "#0a1a4a"], tam: 1.4 },
  marolha: { tam: 1.2 },
  glacimar: { cores: ["#ffffff", "#9fe3f0", "#3a8ac8"], tam: 1.3 },
  nevasco: { extra: "nevasca", tam: 1.3 },
  cactorr: { cores: ["#e8f0a0", "#8fb33a", "#4a6a1a"], extra: "espinhos", tam: 1.2 },
  arvoredo: { cores: ["#a8e05a", "#2d6b2a", "#1a3a14"], tam: 1.5 },
  folhagudo: { tam: 1.2 },
  voltaurus: { tam: 1.5 },
  rochedao: { cores: ["#b8a890", "#5e5246", "#2a221c"], tam: 1.5 },
  areiao: { cores: ["#fff0c0", "#d9b26a", "#8a6a30"], extra: "areia" },
  duneon: { cores: ["#f4d890", "#b8862e", "#5a3a10"], extra: "areia", tam: 1.3 },
  escorpiao: { cores: ["#f0c080", "#c07a3a", "#5a2a10"], extra: "veneno" },
  ratazor: { cores: ["#ffffff", "#c0a080", "#5a4030"], tam: 1.2 },
};

function auraDe(especie, info) {
  const base = AURA_TIPO[info?.tipo] || AURA_TIPO.normal;
  return { tam: 1, ...base, ...(AURA_ESPECIE[especie] || {}), cor: info?.cor || base.cores[1] };
}

function investidaDe(especie, info) {
  const au = auraDe(especie, info), [c0, c1, c2] = au.cores, tam = au.tam;
  const treme = au.estilo === "terra" || tam >= 1.4 ? [0.4, 0.65, 2 * tam] : null;
  return {
    dur: 0.85, fisico: 1.1, aura: c1, treme,
    f(g, k, A, B, x) {
      const r = x.rnd;
      // 1) o poder se juntando em volta do bicho antes de sair
      const junta = fase(k, 0, 0.18);
      if (junta > 0 && k < 0.22) {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + k * 8, d = (18 - junta * 12) * tam;
          ret(g, A.x + Math.cos(a) * d, A.y + Math.sin(a) * d * 0.7, 2, 2, i % 2 ? c1 : c0);
        }
      }
      // 2) a corrida: um cometa da cor do poder, com rastro
      const vai = fase(k, 0.12, 0.42);
      if (vai > 0 && k < 0.5) {
        for (let j = 12; j >= 0; j--) {
          const t = Math.max(0, vai - j * 0.035), p = { x: mist(A.x, B.x, t), y: mist(A.y, B.y, t) };
          const raio = (7 - j * 0.45) * tam, cor = j < 3 ? c0 : j < 7 ? c1 : c2;
          if (raio <= 0.5) continue;
          switch (au.estilo) {
            case "fogo": gotaFogo(g, p.x + (r() - 0.5) * 4, p.y + (r() - 0.5) * 4, raio * 0.6); break;
            case "agua": bola(g, p.x, p.y, raio * 0.7, cor); if (j % 3 === 0) { bola(g, p.x + (r() - 0.5) * 10, p.y - 4 - r() * 6, 1.5, c0); } break;
            case "gelo": bola(g, p.x, p.y, raio * 0.6, cor); if (j % 2) floco(g, p.x + (r() - 0.5) * 14, p.y + (r() - 0.5) * 12, c0); break;
            case "planta": folha(g, p.x + Math.cos(j + k * 20) * 8 * tam, p.y + Math.sin(j + k * 20) * 6 * tam, j + k * 14, c1, c2, 2 + (j % 2)); break;
            case "eletrico": if (j % 3 === 0) zigue(g, p.x - 8, p.y - 6, p.x + 8, p.y + 6, 4, 8, r, c0, c2); bola(g, p.x, p.y, raio * 0.4, c1); break;
            case "terra": bola(g, p.x - j * 1.5, p.y + 6 - r() * 4, raio * 0.55, j % 2 ? c1 : c0); break;
            default: linha(g, p.x - 14, p.y + (j - 6) * 1.2, p.x - 4, p.y + (j - 6) * 1.2, 1, j % 2 ? c0 : c1);
          }
        }
        // aura em volta da "cabeça" do cometa
        const p = { x: mist(A.x, B.x, vai), y: mist(A.y, B.y, vai) };
        g.globalAlpha = 0.35; bola(g, p.x, p.y, 13 * tam, c1); g.globalAlpha = 0.55; bola(g, p.x, p.y, 8 * tam, c0); g.globalAlpha = 1;
      }
      // 3) o impacto, do jeito do poder de cada um
      const bate = fase(k, 0.4, 0.95);
      if (bate > 0 && bate < 1) {
        impacto(g, B, bate, c0, c1, 1.2 * tam);
        switch (au.estilo) {
          case "fogo": for (let i = 0; i < 4; i++) labareda(g, B.x - 10 + i * 7, B.y + 14, (8 + (i % 2) * 5) * tam * (1 - bate * 0.7)); break;
          case "agua": respingo(g, B, bate, [c0, c1, c2], 14, 22 * tam); break;
          case "gelo": gelo(g, B, Math.min(1, bate * 2.5) * (1 - fase(bate, 0.75, 1)), tam); break;
          case "planta": for (let i = 0; i < 8; i++) { const a = i * 0.785 + bate * 3; folha(g, B.x + Math.cos(a) * 22 * bate, B.y + Math.sin(a) * 16 * bate, a, c1, c2, 3); } break;
          case "eletrico": for (let i = 0; i < 4; i++) { const a = i * 1.57 + k * 6; zigue(g, B.x, B.y, B.x + Math.cos(a) * 22 * tam, B.y + Math.sin(a) * 18 * tam, 5, 7, r, c0, c2); } break;
          case "terra": for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.1 + i * 0.16), d = 26 * bate * tam; pedra(g, B.x + Math.cos(a) * d, B.y + 10 + Math.sin(a) * d + 40 * bate * bate, 2 + (i % 2), c2, c1, c0); } break;
          default: respingo(g, { x: B.x, y: B.y + 12 }, bate, ["#d8ccb8", "#ffffff"], 8, 14);
        }
        if (au.extra === "lava" || au.extra === "cinza") respingo(g, { x: B.x, y: B.y + 8 }, bate, au.extra === "lava" ? ["#ffe45c", "#ff5a1f", "#8a1a08"] : ["#8a7a74", "#c8c0b8", "#ff9d3c"], 12, 26);
        if (au.extra === "areia") { g.globalAlpha = 0.6 * (1 - bate); bola(g, B.x, B.y + 10, 10 + 20 * bate, c1); g.globalAlpha = 1; respingo(g, { x: B.x, y: B.y + 12 }, bate, [c0, c1], 16, 24); }
        if (au.extra === "espinhos") for (let i = 0; i < 10; i++) { const a = i * 0.628, d = 8 + 24 * bate; linha(g, B.x + Math.cos(a) * d, B.y + Math.sin(a) * d, B.x + Math.cos(a) * (d + 4), B.y + Math.sin(a) * (d + 4), 1, "#f0f0c0"); }
        if (au.extra === "veneno" && bate > 0.2) for (let i = 0; i < 5; i++) bola(g, B.x - 8 + i * 4, B.y - 6 + ((i * 7 + Math.floor(k * 30)) % 9), 1.5, "#8ae04a");
        if (au.extra === "nevasca") for (let i = 0; i < 14; i++) floco(g, B.x - 24 + ((i * 13 + k * 160) % 48), B.y - 20 + ((i * 7) % 36));
      }
    },
  };
}

// golpe desconhecido: efeito genérico pela cor do tipo
const POR_TIPO = { fogo: "brasa", agua: "jato_agua", planta: "folha_navalha", eletrico: "choque", terra: "pedrada", gelo: "vento_gelado", normal: "investida" };

export class Efeitos {
  constructor(canvas, arena) {
    this.c = canvas;
    this.g = canvas.getContext("2d");
    this.arena = arena;
  }

  // toca a animação do golpe e devolve quando ela acaba
  tocar(golpeId, tipo, deLado, sprite, quem = null) {
    // a Investida é de cada um: envolta no poder (tipo e cor) de quem ataca
    const ef = golpeId === "investida" && quem ? investidaDe(quem.especie, quem.info)
      : EFEITOS[golpeId] || EFEITOS[POR_TIPO[tipo]] || EFEITOS.investida;
    const alvo = deLado === "jogador" ? "inimigo" : "jogador";
    const A = CENTRO[deLado], B = CENTRO[alvo], seed = Math.floor(Math.random() * 1e9);
    const x = { seed, rnd: gerador(seed), peA: PE[deLado], peB: PE[alvo] };
    const dur = ef.dur * 1000;
    if (sprite) { // o bicho avança no golpe físico, ou dá um tranco para trás no golpe "de longe"
      const sx = deLado === "jogador" ? 1 : -1, d = ef.fisico ? 70 * ef.fisico : -10;
      sprite.animate([{ transform: "translate(0,0)" }, { transform: `translate(${sx * d}px, ${-sx * d * 0.45}px)`, offset: ef.fisico ? 0.4 : 0.15 }, { transform: "translate(0,0)" }],
        { duration: ef.fisico ? Math.min(dur, 600) : 380, easing: "ease-in-out" });
      if (ef.aura) { // o próprio bicho brilha com a cor do poder enquanto corre
        sprite.animate([{ filter: "none" }, { filter: `drop-shadow(0 0 6px ${ef.aura}) drop-shadow(0 0 2px ${ef.aura}) brightness(1.25)`, offset: 0.35 },
          { filter: `drop-shadow(0 0 4px ${ef.aura})`, offset: 0.6 }, { filter: "none" }], { duration: Math.min(dur, 700) });
      }
    }
    return new Promise((fim) => {
      const inicio = performance.now();
      let acabou = false;
      const ok = () => { if (!acabou) { acabou = true; this.g.clearRect(0, 0, W, H); this.arena.style.transform = ""; fim(); } };
      setTimeout(ok, dur + 400); // garantia: se a aba ficar parada (tela apagada), a batalha segue
      const passo = () => {
        if (acabou) return;
        const k = Math.max(0, Math.min(1, (performance.now() - inicio) / dur));
        this.g.clearRect(0, 0, W, H);
        x.rnd = gerador(seed + Math.floor(k * 30)); // tremidinha que muda aos poucos
        ef.f(this.g, k, A, B, x);
        if (aj.tremor && ef.treme && k >= ef.treme[0] && k <= ef.treme[1]) {
          const n = ef.treme[2] * 3;
          this.arena.style.transform = `translate(${Math.round((Math.random() - 0.5) * n)}px, ${Math.round((Math.random() - 0.5) * n)}px)`;
        } else this.arena.style.transform = "";
        if (k < 1) requestAnimationFrame(passo);
        else ok();
      };
      requestAnimationFrame(passo);
    });
  }

  // quem levou o golpe balança para os lados
  sacudir(sprite) {
    sprite.animate([{ transform: "translate(0,0)" }, { transform: "translate(-8px,0)" }, { transform: "translate(8px,0)" }, { transform: "translate(-5px,0)" }, { transform: "translate(0,0)" }], { duration: 320 });
  }
}
