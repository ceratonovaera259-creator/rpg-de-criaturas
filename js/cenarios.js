// Cenários das batalhas: um fundo em pixel art (320×176, ampliado 3×) para cada bioma,
// com camadas paradas (céu, montanhas, chão, plataformas) pintadas uma vez e uma camada
// animada por cima (nuvens, neve, brasas, chuva e raios, cachoeira, vagalumes...).

const W = 320, H = 176;
// onde ficam os pés das criaturas (bate com o CSS de .lado.inimigo / .lado.jogador)
export const PE_INIMIGO = { x: 272, y: 68 }, PE_JOGADOR = { x: 48, y: 164 };

function gerador(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const ret = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
function elipse(g, cx, cy, rx, ry, c) {
  g.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
    g.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 1);
  }
}
// céu em faixas com pontilhado na divisa (jeito pixel art de fazer degradê)
function faixas(g, y0, y1, cores) {
  const n = cores.length, h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const a = Math.round(y0 + i * h), b = Math.round(y0 + (i + 1) * h);
    ret(g, 0, a, W, b - a, cores[i]);
    if (i > 0) { g.fillStyle = cores[i - 1]; for (let x = 0; x < W; x += 2) g.fillRect(x + (a % 2), a, 1, 1); }
    if (i < n - 1) { g.fillStyle = cores[i + 1]; for (let x = 0; x < W; x += 2) g.fillRect(x + ((b + 1) % 2), b - 1, 1, 1); }
  }
}
// silhueta de morros/montanhas (soma de senos), pintada de y(x) até o fundo
function serra(g, y, amp, freq, seed, cor, fundo = H, pico = 0) {
  g.fillStyle = cor;
  for (let x = 0; x < W; x++) {
    let o = 0.5 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 2) + 0.2 * Math.sin(x * freq * 5.1 + seed * 3);
    if (pico) o = Math.abs(o) * 2 - 0.4; // cristas pontudas
    const h = Math.round(y - amp * o);
    g.fillRect(x, h, 1, fundo - h);
  }
}
function alturaSerra(x, y, amp, freq, seed, pico = 0) {
  let o = 0.5 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 2) + 0.2 * Math.sin(x * freq * 5.1 + seed * 3);
  if (pico) o = Math.abs(o) * 2 - 0.4;
  return Math.round(y - amp * o);
}
function pontinhos(g, r, y0, y1, n, cores, tam = 1) {
  for (let i = 0; i < n; i++) {
    const y = y0 + r() * (y1 - y0), perto = (y - y0) / (y1 - y0);
    ret(g, r() * W, y, tam + (perto > 0.6 ? 1 : 0), 1, cores[Math.floor(r() * cores.length)]);
  }
}
function pinheiro(g, x, yb, h, cor, cor2, neve) {
  ret(g, x - 1, yb - 3, 2, 3, "#3a2a22");
  for (let i = 0; i < h; i++) {
    const w = Math.round(1 + (i / h) * h * 0.38 + (i % 4 === 3 ? -1 : 0));
    ret(g, x - w, yb - 3 - h + i, w * 2, 1, i % 4 === 0 && neve ? neve : x % 2 ? cor : cor2);
    if (neve && i % 4 === 1) ret(g, x - w, yb - 3 - h + i, Math.max(1, w), 1, neve);
  }
}
function arvore(g, x, yb, r, copa, copa2, tronco) {
  ret(g, x - 1, yb - r, 3, r, tronco);
  elipse(g, x, yb - r - r * 0.6, r, r * 0.8, copa);
  elipse(g, x - r * 0.3, yb - r - r * 0.85, r * 0.55, r * 0.45, copa2);
}
function nuvem(g, x, y, w, cor, sombra) {
  elipse(g, x, y + 2, w * 0.5, 3, sombra);
  elipse(g, x - w * 0.18, y, w * 0.3, 4, cor);
  elipse(g, x + w * 0.12, y - 1, w * 0.28, 5, cor);
  elipse(g, x + w * 0.32, y + 1, w * 0.2, 3, cor);
}
// plataforma oval onde a criatura pisa
function plataforma(g, p, rx, ry, topo, claro, borda, lado) {
  elipse(g, p.x, p.y + 3, rx + 1, ry + 1, lado);
  elipse(g, p.x, p.y, rx + 1, ry + 1, borda);
  elipse(g, p.x, p.y, rx, ry, topo);
  elipse(g, p.x - rx * 0.15, p.y - ry * 0.3, rx * 0.6, ry * 0.45, claro);
}
function plataformas(g, c) {
  plataforma(g, PE_INIMIGO, 44, 9, ...c);
  plataforma(g, PE_JOGADOR, 58, 11, ...c);
}
function tufo(g, x, y, cor, cor2, alt = 4, balanco = 0) {
  for (let i = -2; i <= 2; i++) {
    const h = alt - Math.abs(i) + (i === 0 ? 1 : 0);
    for (let k = 0; k < h; k++) ret(g, x + i + Math.round(balanco * (k / h) * Math.sign(i || 1)), y - k, 1, 1, k > h - 2 ? cor2 : cor);
  }
}
function raio(g, x0, y0, x1, y1, r, cor, cor2) { // zigue-zague do céu até o chão
  let x = x0, y = y0;
  g.fillStyle = cor2;
  while (y < y1) {
    const ny = y + 4 + r() * 6, nx = x + (x1 - x) * 0.2 + (r() - 0.5) * 10;
    for (let s = 0; s <= 8; s++) { const t = s / 8; g.fillRect(Math.round(x + (nx - x) * t) - 1, Math.round(y + (ny - y) * t), 3, 1); }
    g.fillStyle = cor;
    for (let s = 0; s <= 8; s++) { const t = s / 8; g.fillRect(Math.round(x + (nx - x) * t), Math.round(y + (ny - y) * t), 1, 1); }
    g.fillStyle = cor2;
    x = nx; y = ny;
  }
}
function labareda(g, x, yb, h, t, fase) {
  const b = Math.sin(t * 9 + fase) * 1.5;
  for (const [cor, s] of [["#c8321a", 1], ["#ff8a22", 0.66], ["#ffe05a", 0.33]]) {
    const hh = h * (0.4 + 0.6 * s), w = Math.max(1, h * 0.3 * s);
    for (let k = 0; k < hh; k++) {
      const f = k / hh, ww = w * (1 - f * f);
      ret(g, x - ww + b * f, yb - k, Math.max(1, ww * 2), 1, cor);
    }
  }
}

// ---------- os cenários ----------
const CENARIOS = {
  campo: {
    fundo(g, r, op) {
      faixas(g, 0, 60, ["#5aa8e6", "#72b8ec", "#8cc8f0", "#a8d8f4", "#c4e6f6"]);
      serra(g, 50, 14, 0.025, 1.3, "#9cc2dc", 62);
      serra(g, 54, 8, 0.03, 4.1, "#84b4cc", 62);
      serra(g, 60, 6, 0.045, 2.2, "#5e9a50", 70);
      for (let i = 0; i < 26; i++) { const x = r() * W; arvore(g, x, alturaSerra(x, 60, 6, 0.045, 2.2) + 4, 3 + r() * 3, "#3e7a3a", "#5a9a48", "#4a3424"); }
      if (op.lago) { ret(g, 0, 62, W, 9, "#4a8ad0"); ret(g, 0, 62, W, 1, "#8ac0ea"); ret(g, 0, 70, W, 1, "#3a6aa8"); }
      faixas(g, op.lago ? 71 : 62, H, ["#7cc05a", "#76ba54", "#70b44e", "#6aae48"]);
      for (let y = 72; y < H; y += 6) for (let x = (y * 7) % 11; x < W; x += 9 + (y % 5)) ret(g, x, y, 3, 1, "#88cc64");
      pontinhos(g, r, 74, H, 140, ["#ffe25a", "#ffffff", "#ff9ac0", "#c8a0ff"]);
      plataformas(g, ["#8ad064", "#a6e07a", "#4e8a3a", "#5a7a34"]);
    },
    iniciar(e, r) { e.nuvens = [0, 1, 2, 3].map((i) => ({ x: r() * W, y: 8 + r() * 30, w: 30 + r() * 30, v: 2 + r() * 3 })); e.sementes = particulas(r, 10); },
    animar(g, t, e, dt) {
      for (const n of e.nuvens) { n.x += n.v * dt; if (n.x > W + 40) n.x = -40; nuvem(g, n.x, n.y, n.w, "#ffffff", "#d8e8f4"); }
      if (e.lago) for (let i = 0; i < 12; i++) ret(g, (i * 29 + t * 6) % W, 64 + (i % 3) * 2, 4, 1, "#b8dcf6");
      for (const s of e.sementes) { s.x = (s.x + (6 + Math.sin(t + s.f * 6) * 3) * dt) % W; ret(g, s.x, 20 + s.y * 120 + Math.sin(t * 1.3 + s.f * 9) * 4, 1, 1, "#fffbe0"); }
      for (let i = 0; i < 14; i++) tufo(g, 8 + i * 23, H - 1, "#4e9a3a", "#8ad064", 5 + (i % 3), Math.sin(t * 2 + i) * 1.2);
    },
  },

  floresta: {
    fundo(g, r, op) {
      const s = op.sombria;
      faixas(g, 0, 64, s ? ["#1a1628", "#221c34", "#2a2440", "#342c4c"] : ["#9ad2a8", "#a8dab0", "#bce4bc", "#cfeac4"]);
      for (let i = 0; i < 40; i++) { const x = r() * W, w = 3 + r() * 5; ret(g, x, 0, w, 66, s ? "#262036" : "#7aa880"); }
      for (let i = 0; i < 22; i++) { const x = r() * W, w = 5 + r() * 7; ret(g, x, 0, w, 70, s ? "#1c1828" : "#5a7a4a"); ret(g, x, 0, 1, 70, s ? "#2e2840" : "#7a9a60"); }
      for (let i = 0; i < 18; i++) elipse(g, r() * W, r() * 16, 18 + r() * 14, 9 + r() * 6, s ? "#161a20" : i % 2 ? "#3a7a3a" : "#4a8a40");
      if (s) for (let i = 0; i < 7; i++) { const x = 10 + r() * 300, y = 40 + r() * 20; ret(g, x, y, 22, 1, "#1c1828"); ret(g, x + 6, y - 6, 1, 6, "#1c1828"); ret(g, x + 14, y + 1, 1, 5, "#1c1828"); }
      faixas(g, 64, H, s ? ["#262e24", "#2a3428", "#2e382a", "#323c2c"] : ["#4e8a3a", "#538e3c", "#58923e", "#5e9640"]);
      pontinhos(g, r, 68, H, 160, s ? ["#3a4430", "#1e2418", "#4a3a2a"] : ["#7a5a2a", "#a87a3a", "#3e7030", "#6aa84a"]);
      for (let i = 0; i < 16; i++) { // samambaias / cogumelos
        const x = r() * W, y = 72 + r() * 100;
        if (s && i % 3 === 0) { ret(g, x, y - 3, 1, 3, "#c8c0a8"); elipse(g, x, y - 4, 2, 1, "#7af0d0"); }
        else tufo(g, x, y, s ? "#2a4a30" : "#3a7a30", s ? "#3a6a40" : "#6ab04a", 5);
      }
      plataformas(g, s ? ["#3a4a30", "#4a5e3a", "#1e2a1a", "#16201a"] : ["#5e9a40", "#7ab450", "#3a6a2a", "#3a4a24"]);
    },
    iniciar(e, r) { e.folhas = particulas(r, 14); e.vaga = particulas(r, e.sombria ? 18 : 10); e.olhos = [0, 1, 2].map(() => ({ x: 20 + r() * 280, y: 30 + r() * 30, f: r() * 10 })); },
    animar(g, t, e, dt) {
      if (!e.sombria) { // raios de sol entrando pelas copas
        g.globalAlpha = 0.12 + Math.sin(t * 0.7) * 0.04;
        for (let i = 0; i < 4; i++) { g.fillStyle = "#fff6c0"; g.beginPath(); const x = 40 + i * 78; g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x + 54, 120); g.lineTo(x + 30, 120); g.fill(); }
        g.globalAlpha = 1;
        for (const f of e.folhas) { f.y = (f.y + dt * 0.08) % 1; ret(g, (f.x * W + Math.sin(t * 2 + f.f * 6) * 8) % W, f.y * H, 2, 1, f.f > 0.5 ? "#c8a040" : "#6aa84a"); }
      } else { // névoa e olhos no escuro
        g.globalAlpha = 0.18;
        for (let i = 0; i < 5; i++) elipse(g, ((i * 90 + t * (6 + i)) % (W + 120)) - 60, 52 + i * 7, 60, 3, "#8a80b0");
        g.globalAlpha = 1;
        for (const o of e.olhos) { if (Math.sin(t * 0.9 + o.f) > -0.3 && Math.sin(t * 7 + o.f) > -0.95) { ret(g, o.x, o.y, 1, 1, "#ff3030"); ret(g, o.x + 3, o.y, 1, 1, "#ff3030"); } }
      }
      for (const v of e.vaga) {
        const a = Math.sin(t * 2 + v.f * 20);
        if (a > 0) ret(g, (v.x * W + Math.sin(t * 0.6 + v.f * 9) * 10) % W, 40 + v.y * 120 + Math.cos(t * 0.5 + v.f * 5) * 6, 1, 1, a > 0.6 ? "#fbff9a" : "#b8c860");
      }
    },
  },

  deserto: {
    fundo(g, r, op) {
      const d = op.dunas;
      faixas(g, 0, 62, d ? ["#f0a060", "#f4b46c", "#f6c47a", "#f8d48c", "#fae2a6"] : ["#f2c27a", "#f6d08a", "#f8dc9c", "#fae6b4", "#fcf0cc"]);
      elipse(g, 250, 20, 11, 11, "#fff2c8"); elipse(g, 250, 20, 9, 9, "#fffbe8");
      if (d) {
        serra(g, 58, 10, 0.02, 0.7, "#e8b060", 70);
        serra(g, 66, 9, 0.03, 2.9, "#dca050", 80);
        for (let x = 0; x < W; x++) { const h = alturaSerra(x, 66, 9, 0.03, 2.9); if (Math.cos(x * 0.03 + 2.9) > 0) ret(g, x, h, 1, 3, "#f4c878"); }
        faixas(g, 78, H, ["#eec070", "#e8b866", "#e2b05e", "#dca858"]);
        for (let y = 84; y < H; y += 5) for (let x = 0; x < W; x += 2) ret(g, x, y + Math.round(Math.sin(x * 0.08 + y) * 1.5), 2, 1, "#f6d088");
      } else {
        for (const [x, w, h] of [[30, 34, 16], [120, 22, 10], [196, 40, 20], [290, 26, 13]]) { ret(g, x, 62 - h, w, h, "#d0905a"); ret(g, x, 62 - h, w, 2, "#e0a86a"); ret(g, x + w - 4, 62 - h, 4, h, "#b87848"); }
        faixas(g, 62, H, ["#f0d08a", "#ecc880", "#e8c078", "#e4b870"]);
        for (let y = 70; y < H; y += 6) for (let x = 0; x < W; x += 3) ret(g, x, y + Math.round(Math.sin(x * 0.05 + y * 0.3) * 2), 2, 1, "#f6dc9a");
        for (const [x, y, h] of [[18, 92, 14], [300, 100, 18], [150, 74, 8]]) {
          ret(g, x - 1, y - h, 3, h, "#5a9a3a"); ret(g, x - 4, y - h * 0.6, 3, 1, "#5a9a3a"); ret(g, x - 4, y - h * 0.9, 1, h * 0.3, "#5a9a3a");
          ret(g, x + 2, y - h * 0.5, 3, 1, "#5a9a3a"); ret(g, x + 4, y - h * 0.75, 1, h * 0.25, "#5a9a3a"); ret(g, x - 1, y - h, 1, h, "#7aba4a");
        }
        pontinhos(g, r, 66, H, 50, ["#b89060", "#a08050"], 2);
      }
      plataformas(g, d ? ["#f0c878", "#f8dc98", "#c89048", "#a8783a"] : ["#f4d896", "#fbe8b4", "#c8a060", "#a8844a"]);
    },
    iniciar(e, r) { e.poeira = particulas(r, 30); },
    animar(g, t, e, dt, fundo) {
      // calor tremendo no horizonte (miragem)
      for (let y = 40; y < 64; y++) g.drawImage(fundo, 0, y, W, 1, Math.round(Math.sin(t * 4 + y * 0.7) * 1.2), y, W, 1);
      for (const p of e.poeira) { p.x = (p.x + dt * (e.dunas ? 0.25 : 0.12)) % 1; ret(g, p.x * W, 60 + p.y * 110 + Math.sin(t * 3 + p.f * 9) * 2, e.dunas ? 3 : 1, 1, "#fff0c0"); }
    },
  },

  gelo: {
    fundo(g, r) {
      faixas(g, 0, 60, ["#7a88b0", "#8c9cc0", "#a2b4d0", "#bccce0", "#d4e2ee"]);
      serra(g, 44, 18, 0.03, 0.9, "#c8d8ea", 64, 1);
      for (let x = 0; x < W; x++) { const h = alturaSerra(x, 44, 18, 0.03, 0.9, 1); ret(g, x, h, 1, 3, "#ffffff"); if (Math.cos(x * 0.03 + 0.9) < 0) ret(g, x, h + 3, 1, 14, "#a8bcd8"); }
      serra(g, 56, 7, 0.05, 3.3, "#e4eef6", 66);
      for (let i = 0; i < 30; i++) { const x = r() * W; pinheiro(g, x, 62 + r() * 6, 8 + r() * 8, "#2a4a4a", "#24403e", "#f4faff"); }
      faixas(g, 64, H, ["#e8f2f8", "#eef6fb", "#f2f8fc", "#f6fbfe"]);
      for (let y = 70; y < H; y += 7) for (let x = (y * 3) % 13; x < W; x += 13) ret(g, x, y, 6, 1, "#d0e2ee");
      for (const [x, y] of [[30, 96], [292, 112], [170, 80]]) { ret(g, x, y - 5, 7, 5, "#a8e0f4"); ret(g, x + 1, y - 6, 4, 1, "#d8f6ff"); ret(g, x + 5, y - 5, 2, 5, "#7cc0dc"); }
      plataformas(g, ["#f4faff", "#ffffff", "#b8d0e2", "#90aac4"]);
    },
    iniciar(e, r) { e.neve = particulas(r, 90); },
    animar(g, t, e, dt) {
      for (const n of e.neve) {
        n.y = (n.y + dt * (0.08 + n.f * 0.1)) % 1;
        const x = (n.x * W + t * 8 + Math.sin(t * 1.5 + n.f * 20) * 6) % W;
        ret(g, x, n.y * H, n.f > 0.7 ? 2 : 1, n.f > 0.7 ? 2 : 1, "#ffffff");
      }
    },
  },

  vulcao: {
    fundo(g, r, op) {
      const c = op.chamas;
      faixas(g, 0, 62, c ? ["#4a1410", "#6a2014", "#8a3018", "#b0461c", "#d0602a"] : ["#1e1012", "#2e1614", "#401c16", "#58261a", "#74321e"]);
      if (!c) {
        g.fillStyle = "#2a1a1a"; g.beginPath(); g.moveTo(60, 64); g.lineTo(118, 14); g.lineTo(142, 14); g.lineTo(210, 64); g.fill();
        g.fillStyle = "#3a2420"; g.beginPath(); g.moveTo(130, 14); g.lineTo(142, 14); g.lineTo(210, 64); g.lineTo(160, 64); g.fill();
        ret(g, 118, 13, 24, 2, "#ff8a22");
        for (const [x0, pts] of [[124, [[121, 20], [116, 34], [110, 46], [104, 62]]], [136, [[139, 22], [146, 38], [150, 62]]]]) {
          let px = x0, py = 15;
          for (const [x, y] of pts) { for (let s = 0; s < 10; s++) ret(g, px + (x - px) * s / 10, py + (y - py) * s / 10, 2, 2, "#ff6a1a"); px = x; py = y; }
        }
        serra(g, 62, 5, 0.06, 1.1, "#2a1c1c", 70);
      } else {
        serra(g, 56, 6, 0.04, 0.4, "#5a1c12", 66);
        ret(g, 0, 60, W, 6, "#ff6a1a"); ret(g, 0, 60, W, 1, "#ffd04a");
      }
      faixas(g, 64, H, c ? ["#2a1a18", "#2e1c1a", "#321e1a", "#36201c"] : ["#3a2a28", "#3e2c2a", "#42302c", "#46322e"]);
      pontinhos(g, r, 68, H, 80, ["#22160e", "#5a4038"], 2);
      e_rachaduras(g, r, c ? 22 : 12);
      plataformas(g, c ? ["#4a2a22", "#5e382c", "#2a1410", "#1e0e0a"] : ["#5a4440", "#6e5650", "#2e201e", "#24181a"]);
    },
    iniciar(e, r) { e.brasas = particulas(r, e.chamas ? 40 : 24); e.cinza = particulas(r, e.chamas ? 0 : 30); },
    animar(g, t, e, dt) {
      if (e.chamas) for (let x = 4; x < W; x += 11) labareda(g, x, 60, 8 + ((x * 7) % 9), t, x);
      else { // fumaça saindo da cratera
        g.globalAlpha = 0.5;
        for (let i = 0; i < 6; i++) { const k = (t * 0.25 + i / 6) % 1; elipse(g, 130 + Math.sin(k * 6 + i) * 6 + k * 20, 12 - k * 22, 4 + k * 10, 3 + k * 5, "#4a3a3a"); }
        g.globalAlpha = 1;
      }
      const pulso = 0.5 + 0.5 * Math.sin(t * 2.2);
      g.globalAlpha = 0.25 + pulso * 0.35;
      for (const [x, y, w] of e.rach || []) ret(g, x, y, w, 1, "#ffd04a");
      g.globalAlpha = 1;
      if (e.chamas) { g.globalAlpha = 0.13; for (let i = 0; i < 4; i++) elipse(g, ((i * 100 + t * 10) % (W + 140)) - 70, 72 + i * 24, 70, 4, "#ff8a30"); g.globalAlpha = 1; }
      for (const b of e.brasas) {
        b.y = (b.y + dt * (0.06 + b.f * 0.08)) % 1;
        ret(g, (b.x * W + Math.sin(t * 2 + b.f * 30) * 5) % W, H - b.y * H, 1, 1, b.f > 0.5 ? "#ffd04a" : "#ff6a1a");
      }
      for (const c of e.cinza) { c.y = (c.y + dt * 0.05) % 1; ret(g, (c.x * W + Math.sin(t + c.f * 9) * 8) % W, c.y * H, 1, 1, "#8a7a78"); }
    },
  },

  selva: {
    fundo(g, r) {
      faixas(g, 0, 54, ["#6ac0e0", "#80cce6", "#98d8ea", "#b4e4ee"]);
      // paredão de terra com degraus e a cachoeira descendo
      for (const [x, w, y] of [[96, 130, 10], [80, 160, 26], [64, 196, 40]]) { ret(g, x, y, w, 56 - y, "#7a5a3a"); ret(g, x, y, w, 3, "#4a9a3a"); ret(g, x, y + 3, w, 1, "#5a4028"); }
      for (let i = 0; i < 30; i++) elipse(g, 64 + r() * 196, 10 + r() * 44, 3 + r() * 4, 2 + r() * 2, r() > 0.5 ? "#3e8a34" : "#5aaa44");
      ret(g, 0, 54, W, 12, "#3a86b8"); ret(g, 0, 54, W, 1, "#8ad0f0"); ret(g, 0, 65, W, 1, "#2a6a98");
      for (let i = 0; i < 9; i++) { // palmeiras e árvores de copa larga nos lados
        const x = i < 5 ? 4 + i * 14 : 236 + (i - 5) * 22, yb = 58;
        ret(g, x, yb - 26, 2, 26, "#6a4a2a");
        for (let k = 0; k < 5; k++) { const a = -2.6 + k * 0.55; for (let s = 0; s < 12; s++) ret(g, x + Math.cos(a) * s, yb - 26 + Math.sin(a) * s + (s * s) / 30, 2, 1, k % 2 ? "#2e7a2e" : "#4a9a3a"); }
      }
      faixas(g, 66, H, ["#4aa040", "#46983c", "#429038", "#3e8834"]);
      pontinhos(g, r, 70, H, 70, ["#ff5a3a", "#ffd23a", "#ff8ad0", "#ffffff"]);
      for (let i = 0; i < 18; i++) tufo(g, r() * W, 72 + r() * 100, "#2e7a2e", "#5aba4a", 6);
      plataformas(g, ["#5ab44a", "#7ac860", "#3a7a30", "#5a4028"]);
    },
    iniciar(e, r) { e.borboletas = particulas(r, 5); e.peixe = { t: 2 }; },
    animar(g, t, e, dt) {
      for (const [x, y0, y1, w] of [[150, 11, 26, 8], [146, 27, 40, 12], [142, 41, 55, 16]]) { // cachoeira em degraus
        ret(g, x, y0, w, y1 - y0, "#a8dcf4");
        for (let y = y0; y < y1; y++) for (let k = 0; k < w; k += 3) if (((y * 3 + k * 5 - Math.floor(t * 30)) % 9 + 9) % 9 < 3) ret(g, x + k, y, 2, 1, "#ffffff");
        for (let k = 0; k < 5; k++) elipse(g, x + w / 2 + Math.sin(t * 3 + k) * w * 0.5, y1 + 1, 3, 1, "#f4fcff");
      }
      g.globalAlpha = 0.35; elipse(g, 150, 54, 26 + Math.sin(t) * 2, 4, "#ffffff"); g.globalAlpha = 1;
      for (let i = 0; i < 10; i++) ret(g, (i * 37 + t * 5) % W, 57 + (i % 4) * 2, 5, 1, "#7ac4ea");
      e.peixe.t -= dt; // peixe pulando no lago
      if (e.peixe.t < 0) { e.peixe = { t: 4 + Math.random() * 4, x: 30 + Math.random() * 260, k: 0 }; }
      if (e.peixe.x && e.peixe.k < 1) { e.peixe.k += dt * 0.9; const k = e.peixe.k; ret(g, e.peixe.x + k * 14, 60 - Math.sin(k * Math.PI) * 12, 4, 2, "#ff9a3a"); if (k > 0.9) ret(g, e.peixe.x + 12, 59, 6, 1, "#ffffff"); }
      for (const b of e.borboletas) { const x = (b.x * W + t * 10 * (b.f - 0.5)) % W, y = 80 + b.y * 80 + Math.sin(t * 2 + b.f * 9) * 8, a = Math.floor(t * 8 + b.f * 9) % 2; ret(g, (x + W) % W, y, a ? 3 : 1, 2, b.f > 0.5 ? "#ffcf3a" : "#5af0ff"); }
    },
  },

  planalto: {
    fundo(g, r) {
      faixas(g, 0, 60, ["#14161f", "#1c1f2c", "#252a3a", "#2e3446", "#3a4256"]);
      for (let i = 0; i < 14; i++) elipse(g, r() * W, 4 + r() * 26, 24 + r() * 24, 6 + r() * 5, i % 2 ? "#262a38" : "#30364a");
      serra(g, 58, 6, 0.04, 1.8, "#2a3a30", 66);
      for (const [x, h] of [[40, 30], [110, 22], [205, 34], [290, 26]]) {
        g.fillStyle = "#3a3a44"; g.beginPath(); g.moveTo(x - 5, 64); g.lineTo(x, 64 - h); g.lineTo(x + 5, 64); g.fill();
        ret(g, x, 64 - h, 1, h, "#5a5a68");
      }
      faixas(g, 64, H, ["#2e4a32", "#324e34", "#365238", "#3a563a"]);
      for (let i = 0; i < 26; i++) tufo(g, r() * W, 70 + r() * 104, "#24402a", "#4a6a40", 5);
      plataformas(g, ["#3e5e40", "#4e7250", "#22382a", "#262a30"]);
    },
    iniciar(e, r) { e.chuva = particulas(r, 120); e.raio = { t: 1.5, vida: 0 }; e.faiscas = particulas(r, 6); },
    animar(g, t, e, dt) {
      g.fillStyle = "#8aa0c8";
      for (const c of e.chuva) { c.y = (c.y + dt * (1.4 + c.f)) % 1; const x = (c.x * W - c.y * 30 + W) % W, y = c.y * H; g.fillRect(Math.round(x), Math.round(y), 1, 3); }
      e.raio.t -= dt;
      if (e.raio.t < 0) { const alvos = [40, 110, 205, 290]; e.raio = { t: 2.5 + Math.random() * 4, vida: 0.35, x: alvos[Math.floor(Math.random() * 4)], seed: Math.random() * 1e9 }; }
      if (e.raio.vida > 0) {
        e.raio.vida -= dt;
        const r = gerador(e.raio.seed);
        g.globalAlpha = Math.min(1, e.raio.vida * 4) * 0.35; ret(g, 0, 0, W, H, "#e8f0ff"); g.globalAlpha = 1;
        if (e.raio.vida > 0.15) raio(g, e.raio.x + (r() - 0.5) * 30, 0, e.raio.x, 36, r, "#ffffff", "#9ad8ff");
      }
      for (const f of e.faiscas) { if (Math.sin(t * 6 + f.f * 40) > 0.6) { const x = f.x * W, y = 80 + f.y * 90; ret(g, x, y, 1, 1, "#fff6a0"); ret(g, x + 1, y - 1, 1, 1, "#8ff0ff"); ret(g, x - 1, y - 2, 1, 1, "#fff6a0"); } }
    },
  },

  pedregoso: {
    fundo(g, r, op) {
      faixas(g, 0, 56, ["#6a7a90", "#7a8aa0", "#8c9cb0", "#a0aec0"]);
      serra(g, 40, 16, 0.035, 0.6, "#6a6670", 66, 1);
      serra(g, 50, 10, 0.05, 2.4, "#7c7882", 66, 1);
      for (let x = 0; x < W; x += 1) if (x % 7 === 0) ret(g, x, alturaSerra(x, 50, 10, 0.05, 2.4, 1) + 2, 1, 14, "#5a5662");
      elipse(g, 230, 60, 16, 14, "#1a1820"); ret(g, 214, 60, 33, 8, "#1a1820"); elipse(g, 230, 60, 12, 10, "#0e0c12");
      faixas(g, 64, H, ["#8a8278", "#857d73", "#80786e", "#7b7369"]);
      pontinhos(g, r, 66, H, 220, ["#a49c90", "#6a6258", "#5e564c", "#b8b0a4"], 2);
      e_cristais(g, r, op);
      plataformas(g, ["#9a9288", "#b0a89c", "#5e574e", "#4a443c"]);
    },
    iniciar(e, r) { e.brilhos = particulas(r, 14); },
    animar(g, t, e) {
      for (const [x, y, cor] of e.cristalPos || []) { const a = Math.sin(t * 2 + x * 0.3); if (a > 0.7) { ret(g, x, y - 1, 1, 3, "#ffffff"); ret(g, x - 1, y, 3, 1, "#ffffff"); } else if (a > 0.2) ret(g, x, y, 1, 1, cor); }
      for (const b of e.brilhos) { b.y = (b.y + 0.001) % 1; ret(g, b.x * W + Math.sin(t * 0.5 + b.f * 9) * 6, 70 + b.y * 100, 1, 1, "#d8d0e8"); }
    },
  },
};

// rachaduras acesas no chão (vulcão / campos de chamas): guardadas para piscar na animação
let ultimasRachaduras = [];
function e_rachaduras(g, r, n) {
  ultimasRachaduras = [];
  for (let i = 0; i < n; i++) {
    let x = r() * W, y = 72 + r() * 100;
    for (let k = 0; k < 6; k++) {
      const w = 2 + Math.floor(r() * 4);
      ret(g, x, y, w, 1, "#c8401a"); ultimasRachaduras.push([x, y, w]);
      x += w; y += r() > 0.5 ? 1 : -1;
    }
  }
}
let ultimosCristais = [];
function e_cristais(g, r) {
  ultimosCristais = [];
  const cores = [["#6ac8ff", "#bfeaff", "#3a7ac0"], ["#c08aff", "#e8d0ff", "#7a4ac0"], ["#ff8ac8", "#ffd0ea", "#c04a8a"], ["#6affb0", "#c8ffe0", "#2aa070"]];
  for (let i = 0; i < 16; i++) {
    const [c, cl, cs] = cores[Math.floor(r() * 4)], x = r() * W, y = i < 8 ? 58 + r() * 8 : 74 + r() * 96, n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const h = 5 + r() * (i < 8 ? 8 : 12), xx = x + k * 3 - n, w = 2;
      g.fillStyle = c; g.beginPath(); g.moveTo(xx - w, y); g.lineTo(xx, y - h); g.lineTo(xx + w, y); g.fill();
      ret(g, xx - 1, y - h * 0.7, 1, h * 0.6, cl); ret(g, xx + 1, y - h * 0.5, 1, h * 0.5, cs);
    }
    ultimosCristais.push([Math.round(x), Math.round(y - 8), cl]);
  }
}
function particulas(r, n) { return Array.from({ length: n }, () => ({ x: r(), y: r(), f: r() })); }

// terreno (do servidor) + região (nome do lugar no mapa) → cenário e variações
export function escolherCenario(terreno, regiao = "") {
  const op = {};
  let nome = "campo";
  switch (terreno) {
    case "floresta": nome = "floresta"; op.sombria = /Sombria|Musgo|Bebedouro/.test(regiao); break;
    case "deserto": nome = "deserto"; break;
    case "dunas": nome = "deserto"; op.dunas = true; break;
    case "gelo": nome = "gelo"; break;
    case "vulcao": nome = "vulcao"; break;
    case "chão de fogo": nome = "vulcao"; op.chamas = true; break;
    case "selva": nome = "selva"; break;
    case "planalto": nome = "planalto"; break;
    case "pedregoso": nome = "pedregoso"; break;
    default: op.lago = /Lago|Bebedouro/.test(regiao);
  }
  return { nome, op };
}

export class Cenario {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext("2d");
    this.fundo = document.createElement("canvas");
    this.fundo.width = W; this.fundo.height = H;
    this.rodando = false;
  }
  iniciar(terreno, regiao) {
    const { nome, op } = escolherCenario(terreno, regiao);
    const cen = CENARIOS[nome], r = gerador(nome.length * 7919 + (op.sombria ? 3 : 0) + (op.dunas ? 5 : 0) + (op.chamas ? 11 : 0) + (op.lago ? 13 : 0));
    const fg = this.fundo.getContext("2d");
    fg.clearRect(0, 0, W, H);
    this.estado = { ...op };
    cen.fundo(fg, r, op, this.estado);
    this.estado.rach = ultimasRachaduras;
    this.estado.cristalPos = ultimosCristais;
    cen.iniciar?.(this.estado, r);
    this.cen = cen;
    this.t = 0;
    this.antes = performance.now();
    if (!this.rodando) { this.rodando = true; requestAnimationFrame(() => this.quadro()); }
  }
  parar() { this.rodando = false; }
  quadro() {
    if (!this.rodando) return;
    const agora = performance.now(), dt = Math.min(0.1, (agora - this.antes) / 1000);
    this.antes = agora; this.t += dt;
    const g = this.g;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.fundo, 0, 0);
    this.cen.animar?.(g, this.t, this.estado, dt, this.fundo);
    requestAnimationFrame(() => this.quadro());
  }
}
