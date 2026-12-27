// Peça 3 da Beta 3.0: construções e objetos no mesmo traço fino dos personagens (3 pontos por pixel de arte).
//
// pintarFino(nome) devolve os pixels { w, h, cores, ...pontos }. Os "pontos" (janelas, luzes, fumaça...) são os lugares
// que o mapa anima, em pixels de arte. Quem pede é a classe Finos, de preferência pelo pintor.js, fora da linha principal.
// Os desenhos antigos (construcoes.js) continuam: aparecem até o fino ficar pronto e servem à primeira pessoa.
import { Tinta, h, ruido, pal, rgb, tom, escolhe } from "./tinta.js";
import { pintarGente } from "./gente.js";

const MAD = pal("#2a180c", "#4e3018", "#74491f", "#99652f", "#bd8748"); // madeira
const FERRO = pal("#17171c", "#34353e", "#565964", "#858995", "#c0c5d0");
const NEVE = pal("#7f9dba", "#abc5da", "#d3e3ef", "#eef5fa", "#ffffff");
const VERDE = pal("#17351a", "#28552a", "#3f7a38", "#5f9f4a", "#90c866");

// ---------- Materiais: cada um devolve a cor do ponto (x, y) ----------
const TELHADO = {
  telha: (p, s) => (x, y) => { // telhas curvas, uma fileira cobrindo a outra
    const r = Math.floor(y / 7), fy = y - r * 7, dx = x + (r % 2) * 4 + 800, fx = dx % 8, id = Math.floor(dx / 8);
    let i = 2.2 + (h(id, r, s) - 0.5) * 1.5;
    if (fy === 6 || (fy === 5 && (fx < 1 || fx > 6))) i = 0;
    else { if (fy === 0) i -= 1.1; if (fx === 7) i -= 1; if ((fx === 2 || fx === 3) && fy > 1 && fy < 5) i += 1; if (fy === 5) i += 0.5; }
    return escolhe(p, i, x, y, s);
  },
  palha: (p, s) => (x, y) => { // feixes de palha em camadas, com a ponta desfiada
    const yy = y + ruido(x / 2.5, 3, s) * 6, f = (((yy % 15) + 15) % 15) / 15;
    if (f < 0.1) return p[0];
    return escolhe(p, 1 + f * 2.1 + (h(x, Math.floor(yy / 6), s) - 0.5) * 2, x, y, s);
  },
  folhas: (p, s) => (x, y) => { // folhas de palmeira, em bicos
    const r = Math.floor(y / 11), fx = (((x + (r % 2) * 8) % 16) + 16) % 16, yy = y - (8 - Math.abs(fx - 8)) * 0.9, f = (((yy % 11) + 11) % 11) / 11;
    if (f > 0.9) return p[0];
    return escolhe(p, 3.6 - f * 2.6 + (fx === 8 ? 1 : 0) + ((x + Math.floor(yy)) % 3 === 0 ? -0.9 : 0), x, y, s);
  },
  placas: (p, s) => (x, y) => { // placas de pedra
    const r = Math.floor(y / 8), fy = y - r * 8, dx = x + Math.floor(h(r, 1, s) * 11), id = Math.floor(dx / 11), fx = dx % 11;
    if (fy === 7 || fx === 10) return p[0];
    return escolhe(p, 2.1 + (h(id, r, s) - 0.5) * 2 + (fy === 0 ? -0.9 : fy === 6 ? 0.8 : 0) + (fx === 0 ? 0.6 : 0), x, y, s);
  },
  metal: (p, s) => (x, y) => escolhe(p, [3.4, 2.8, 2.2, 1.8, 1.2, 0.4][((x % 6) + 6) % 6] + (h(x >> 3, y >> 2, s) < 0.1 ? -1 : 0) + (y % 19 === 0 ? -1.2 : 0), x, y, s),
};
const PAREDE = {
  toras: (p, s) => (x, y) => {
    const r = Math.floor(y / 8), fy = y - r * 8;
    if (fy === 7) return p[0];
    return escolhe(p, [2.8, 3.7, 3.4, 2.8, 2.2, 1.6, 0.9][fy] + (ruido(x / 9, r * 3 + fy / 2, s) - 0.5) * 1.6 - (h(x >> 2, r, s) < 0.03 ? 1.5 : 0), x, y, s);
  },
  tabuas: (p, s) => (x, y) => {
    const r = Math.floor(y / 8), fy = y - r * 8, corte = (x + Math.floor(h(r, 2, s) * 40)) % 40 === 0;
    if (fy === 7 || corte) return p[0];
    return escolhe(p, 2.5 + (h(r, Math.floor((x + h(r, 2, s) * 40) / 40), s) - 0.5) * 0.9 + (fy === 0 ? 0.9 : fy === 6 ? -0.7 : 0) + (ruido(x / 8, y * 1.3, s) - 0.5) * 1.5, x, y, s);
  },
  tabuasPe: (p, s) => (x, y) => {
    const c = Math.floor(x / 8), fx = x - c * 8;
    if (fx === 7) return p[0];
    return escolhe(p, 2.3 + (h(c, 1, s) - 0.5) * 1.1 + (fx === 0 ? 0.9 : fx === 6 ? -0.7 : 0) + (ruido(x * 1.3, y / 9, s) - 0.5) * 1.6, x, y, s);
  },
  blocos: (p, s) => (x, y) => {
    const r = Math.floor(y / 9), fy = y - r * 9, dx = x + (r % 2) * 7 + Math.floor(h(r, 4, s) * 4), id = Math.floor(dx / 14), fx = dx - id * 14;
    if (fy === 8 || fx === 13) return p[0];
    return escolhe(p, 2.3 + (h(id, r, s) - 0.5) * 1.5 + (fy === 0 || fx === 0 ? 0.9 : fy === 7 || fx === 12 ? -0.8 : 0) + (ruido(x / 3, y / 3, s) - 0.5) * 1.3, x, y, s);
  },
  bambu: (p, s) => (x, y) => {
    const c = Math.floor(x / 5), fx = x - c * 5, no = (y + Math.floor(h(c, 1, s) * 22)) % 22;
    if (fx === 4 || no === 0) return p[0];
    return escolhe(p, [2.8, 3.8, 2.7, 1.7][fx] + (no === 1 ? 0.8 : 0) + (h(c, 2, s) - 0.5), x, y, s);
  },
  reboco: (p, s) => (x, y) => escolhe(p, 2.9 + (ruido(x / 12, y / 9, s) - 0.5) * 1.8 + (h(x, y, s) < 0.05 ? -0.7 : 0), x, y, s),
};

// ---------- Peças das casas ----------
function janela(t, x, y, w, a, mold, { acesa = true, abas = null, flor = false, neve = false } = {}) {
  if (abas) for (const sx of [x - 7, x + w + 1]) t.ret(sx, y - 1, 6, a + 2, (px, py) => (px === sx || px === sx + 5 || py === y - 1 || py === y + a ? abas[1] : (py - y) % 3 === 0 ? abas[1] : abas[2]));
  t.ret(x - 2, y - 2, w + 4, a + 4, mold[1]); t.ret(x - 2, y - 2, w + 4, 1, mold[3]); t.ret(x - 2, y - 2, 1, a + 4, mold[2]);
  const vidro = acesa ? pal("#b8691c", "#e89a34", "#ffc552", "#ffe08a", "#fff6cc") : pal("#1c2438", "#2c3c58", "#44607e", "#6c90ac", "#b4d4e4");
  t.ret(x, y, w, a, (px, py) => escolhe(vidro, 3.4 - ((py - y) / a) * 2 + (px - x < w * 0.35 ? 0.7 : 0), px, py, 9));
  t.ret(x + Math.floor(w / 2), y, 1, a, mold[1]); t.ret(x, y + Math.floor(a / 2), w, 1, mold[1]);
  t.ret(x - 3, y + a + 2, w + 6, 2, mold[3]); t.ret(x - 3, y + a + 4, w + 6, 1, mold[0]);
  if (neve) t.ret(x - 3, y + a + 1, w + 6, 2, NEVE[4]);
  if (flor) {
    t.ret(x - 2, y + a + 4, w + 4, 5, MAD[2]); t.ret(x - 2, y + a + 8, w + 4, 1, MAD[0]);
    for (let i = -2; i < w + 2; i++) for (let k = 0; k < 5; k++) if (h(x + i, k, 5) < 0.75) t.set(x + i, y + a + 4 - k, VERDE[1 + Math.floor(h(i, k, 6) * 4)]);
    for (let i = 0; i < 5; i++) { const fx = x - 1 + Math.round((i / 4) * (w + 1)), fy = y + a + 1 - (i % 2) * 2, c = [rgb("#f0506a"), rgb("#ffd34a"), rgb("#fdf4ff")][(i + x) % 3]; t.set(fx, fy, c); t.set(fx + 1, fy, c); t.set(fx, fy + 1, tom(c, 0.8)); }
  }
}
function porta(t, x, y, w, a, cor, mold, { luz = null } = {}) { // arco em cima
  const c = x + w / 2, r = w / 2 + 2;
  t.el(c, y + r - 2, r, r, mold[1]); t.ret(x - 2, y + r - 3, w + 4, a - r + 3, mold[1]); t.ret(x - 2, y + r - 3, 1, a - r + 3, mold[3]);
  const dentro = (px, py) => {
    if (luz) return escolhe(luz, 1.2 + ((py - y) / a) * 2.4, px, py, 4);
    const f = (px - x) % 5;
    return f === 4 ? cor[0] : escolhe(cor, 2.5 + (f === 0 ? 0.8 : 0) + (ruido(px, py / 5, 8) - 0.5) * 1.4, px, py, 8);
  };
  t.el(c, y + w / 2, w / 2, w / 2, dentro); t.ret(x, y + Math.floor(w / 2), w, a - Math.floor(w / 2), dentro);
  if (!luz) { for (const k of [0.38, 0.78]) { t.ret(x, Math.round(y + a * k), w - 3, 2, FERRO[1]); t.set(x + 1, Math.round(y + a * k), FERRO[4]); } t.ret(x + w - 5, Math.round(y + a * 0.58), 2, 3, rgb("#ffd45c")); }
  t.ret(x - 5, y + a, w + 10, 3, (px, py) => (py === y + a ? rgb("#b9b2a8") : rgb("#77716a")));
}
function cobertaDeNeve(t, pts, eave, s) { // neve grossa no telhado, com a beirada pendurada
  const topo = Math.min(...pts.map((p) => p[1]));
  t.poli(pts, (x, y) => {
    const fim = eave - 11 + (ruido(x / 7, 1, s) - 0.5) * 13;
    if (y > fim) return null;
    if (y > fim - 2) return NEVE[0];
    const d = ruido(x / 9, y / 6, s) - ruido((x + 3) / 9, (y + 3) / 6, s);
    return escolhe(NEVE, 3.4 + d * 5 - (y > fim - 5 ? 1.2 : 0) - (y < topo + 2 ? -0.6 : 0) - (x > t.w * 0.62 ? 0.9 : 0), x, y, s);
  });
}
function cruz(t, cx, cy, r = 9) { // a placa da cura: bem visível em todo lugar
  t.el(cx, cy, r + 2, r + 2, rgb("#5a2026")); t.el(cx, cy, r + 0.6, r + 0.6, rgb("#e6dcd4")); t.el(cx - 0.6, cy - 0.6, r - 0.6, r - 0.6, rgb("#ffffff"));
  const e = Math.max(2, Math.round(r * 0.36)), b = Math.round(r * 0.66);
  t.ret(cx - e / 2, cy - b, e, b * 2, rgb("#e0262e")); t.ret(cx - b, cy - e / 2, b * 2, e, rgb("#e0262e"));
  t.ret(cx - e / 2, cy - b, 1, b * 2, rgb("#ff6a6a"));
}
function moita(t, cx, y, r, s, p = VERDE, flores = null) {
  t.el(cx, y - r * 0.6, r, r * 0.75, (px, py) => (h(px, py, s) < 0.1 && py < y - r ? null : escolhe(p, 2.4 - (py - (y - r * 0.6)) / r * 1.6 - (px - cx) / r + (ruido(px / 2, py / 2, s) - 0.5) * 3, px, py, s)));
  if (flores) for (let i = 0; i < 5; i++) { const x = cx + (h(i, 1, s) - 0.5) * r * 1.6, yy = y - r * (0.3 + h(i, 2, s) * 0.8); t.ret(x, yy, 2, 2, flores); t.set(x, yy, rgb("#ffffff")); }
}
function barril(t, x, y) {
  t.ret(x, y - 15, 12, 15, (px, py) => { const f = px - x; return py - y === -12 || py - y === -4 ? FERRO[2 + (f < 4)] : f % 4 === 3 ? MAD[0] : escolhe(MAD, 3.3 - f * 0.18, px, py, 3); });
  t.el(x + 6, y - 15, 6, 2, MAD[1]);
}
function pote(t, cx, y, r, cor) { t.el(cx, y - r, r, r, (px, py) => tom(cor, px < cx - r * 0.2 ? 1.18 : px > cx + r * 0.4 ? 0.68 : 0.95)); t.ret(cx - r * 0.5, y - r * 2.1, r, 3, tom(cor, 0.75)); t.ret(cx - r * 0.7, y - r * 2.2, r * 1.4, 1, tom(cor, 1.2)); }
function lampiao(t, x, y) { t.ret(x, y - 5, 1, 5, FERRO[1]); t.ret(x - 2, y, 5, 1, FERRO[1]); t.ret(x - 2, y + 1, 5, 6, rgb("#ffcb5c")); t.ret(x - 1, y + 2, 2, 4, rgb("#fff4c4")); t.ret(x - 2, y + 7, 5, 1, FERRO[1]); }
function cristalzinho(t, cx, y, l, a, p) { // um cristal facetado
  t.poli([[cx - l, y], [cx - l, y - a * 0.68], [cx - l * 0.15, y - a], [cx + l, y - a * 0.6], [cx + l, y]], (px, py) => { const u = (px - cx) / l; return escolhe(p, (u < -0.35 ? 3.3 : u < 0.15 ? 2.4 : 1.2) + (Math.abs(u + 0.35) < 1 / l ? 1.4 : 0) + ((py - y) / a < -0.8 ? 0.8 : 0) - ((py - y) / a > -0.15 ? 0.7 : 0), px, py, 7); });
}

// A casa de duas águas: parede da frente, telhado inclinado para cá e um frontão em cima da porta
function casa(o) {
  const { W = 126, H = 138, s, pp, tp, parede, telhado, mold = MAD, cont = "#1a1018", portaCor = MAD } = o;
  const t = new Tinta(W, H), c = W / 2, yB = H - 4 - (o.sobe || 0), pequena = W < 110;
  const x0 = Math.round(W * 0.11), x1 = W - x0, yP = Math.round(yB - (o.alt ?? (pequena ? 44 : 57))), eave = yP + 5, cume = o.cume ?? (pequena ? yP - 34 : yP - 50);
  const meta = {};
  o.antes?.(t, { c, yB, x0, x1, yP, eave, cume });
  // parede
  t.ret(x0, yP, x1 - x0, yB - yP, PAREDE[parede](pp, s));
  if (parede === "toras") for (const x of [x0 - 3, x1 - 3]) for (let y = yP - (yP % 8); y < yB - 3; y += 8) if (y > yP) { t.el(x + 3, y + 3.5, 3.6, 3.6, pp[3]); t.el(x + 3, y + 3.5, 1.8, 1.8, pp[1]); }
  if (parede !== "toras" && parede !== "bambu") for (const x of [x0, x1 - 4]) t.ret(x, yP, 4, yB - yP, (px, py) => escolhe(o.coluna ?? mold, 3 - (px - x) * 0.6, px, py, s));
  if (o.vigas) { // enxaimel
    for (const x of [Math.round(W * 0.35), Math.round(W * 0.62)]) t.ret(x, yP, 4, yB - yP, (px, py) => escolhe(mold, 3 - (px - x) * 0.7, px, py, s));
    t.ret(x0, yB - 21, x1 - x0, 3, mold[2]); t.ret(x0, yB - 18, x1 - x0, 1, mold[0]);
  }
  // alicerce de pedra
  const pe = o.pedraPe ?? pal("#3c3936", "#5c5853", "#7c7770", "#9c978e", "#bdb8ae");
  if (!o.semPe) t.ret(x0 - 2, yB - 7, x1 - x0 + 4, 8, (x, y) => { const k = x + Math.floor(h(0, y >> 2, s) * 6) * (y >> 2), f = k % 9; return f === 8 || y === yB ? pe[0] : escolhe(pe, 2.3 + (h(Math.floor(k / 9), y >> 2, s) - 0.5) * 1.6 + (f === 0 || y === yB - 7 ? 0.8 : 0), x, y, s); });
  t.escurece(x0, yP, x1 - x0, 13, (x, y) => 0.55 + ((y - yP) / 13) * 0.45); // sombra do beiral
  t.escurece(x0, yP, x1 - x0, yB - yP + 1, (x) => 1.07 - ((x - x0) / (x1 - x0)) * 0.22);
  // janelas e porta
  const jw = pequena ? 8 : 12, ja = pequena ? 10 : 14, jy = yP + (pequena ? 15 : 20), jx = pequena ? x0 + 6 : x0 + 11;
  for (const x of [jx, W - jx - jw]) if (!o.semJanelas) janela(t, x, jy, jw, ja, mold, o.jan);
  const pw = pequena ? 17 : 19, pa = o.pa ?? (pequena ? 27 : 36);
  porta(t, Math.round(c - pw / 2), yB - pa - 1, pw, pa, portaCor, mold, { luz: o.luzPorta });
  // telhado
  const bx = Math.round(W * 0.02), rx = Math.round(W * 0.16), T0 = [[rx, cume], [W - rx, cume], [W - bx, eave], [bx, eave]], cor = TELHADO[telhado](tp, s + 1);
  t.poli(T0, cor);
  if (o.neve) cobertaDeNeve(t, T0, eave, s);
  t.escurece(0, cume, W, eave - cume, (x, y) => 1.1 - (x / W) * 0.26 - (1 - (y - cume) / (eave - cume)) * 0.08);
  if (!o.neve) { t.ret(rx - 1, cume - 2, W - rx * 2 + 2, 4, (x, y) => (x % 9 === 0 ? tp[0] : tp[y < cume ? 4 : 2])); } else t.ret(rx, cume - 3, W - rx * 2, 5, (x, y) => (h(x, 1, s) < 0.15 && y < cume - 2 ? null : NEVE[y < cume ? 4 : 3]));
  t.ret(bx, eave, W - bx * 2, 3, (x, y) => (y === eave ? (o.neve ? NEVE[1] : tp[1]) : mold[y === eave + 1 ? 2 : 0])); // tábua do beiral
  if (o.chamine) {
    const kx = Math.round(W * 0.74), ky = cume - 13, ka = 30, kw = pequena ? 10 : 13, pc = o.pedraCh ?? pe;
    t.ret(kx, ky, kw, ka, (x, y) => { const f = PAREDE.blocos(pc, 5)(x * 2, y * 2); return tom(f, x - kx < 4 ? 1.12 : x - kx > kw - 4 ? 0.72 : 0.95); });
    t.ret(kx - 2, ky - 3, kw + 4, 4, (x, y) => (o.neve ? NEVE[y === ky ? 1 : 4] : pc[y === ky - 3 ? 4 : 2]));
    t.ret(kx + 2, ky - 4, kw - 4, 1, rgb("#16110f"));
    meta.fumaca = { x: (kx + kw / 2) / 3, y: (ky - 4) / 3 };
  }
  // frontão
  const g = pequena ? 21 : 27, ap = eave - (pequena ? 33 : 41), gy = eave + 5;
  t.sombra([[c + 2, ap], [c + g + 14, gy - 3], [c, gy - 3]], 0.66);
  t.poli([[c, ap], [c + g, gy], [c - g, gy]], ((mat) => (x, y) => tom(mat(x, y), (x > c ? 0.84 : 1) * (y - ap < 18 ? 0.84 : 1)))(PAREDE[o.frontao ?? parede](pp, s + 3)));
  if (o.cruz) cruz(t, c, gy - (pequena ? 12 : 15), pequena ? 7 : 9); else { t.el(c, gy - 15, 6.4, 6.4, mold[1]); t.el(c, gy - 15, 4.6, 4.6, (x, y) => (Math.round(x - c) === 0 || Math.round(y - gy + 15) === 0 ? mold[1] : y < gy - 15 ? rgb("#ffe08a") : rgb("#f0a83c"))); }
  for (const l of [-1, 1]) {
    const e = pequena ? 7 : 8, q = [[c, ap - e], [c + l * (g + 5), gy - 2], [c + l * (g + 5), gy + 3], [c, ap + 2]];
    t.poli(q, (x, y) => tom(cor(x, y), l < 0 ? 1.12 : 0.8));
    if (o.neve) t.poli([[c, ap - e - 1], [c + l * (g + 5), gy - 3], [c + l * (g + 5), gy], [c, ap - 2]], (x, y) => NEVE[(l < 0 ? 4 : 2) - (h(x, y, s) < 0.12 ? 1 : 0)]);
    t.linha(c, ap + 2, c + l * (g + 5), gy + 3, mold[0]);
  }
  t.ret(c - g, gy, g * 2, 2, (x, y) => mold[y === gy ? 3 : 0]);
  o.depois?.(t, { c, yB, x0, x1, yP, eave, cume, gy, g, meta });
  if (o.neve) {
    for (let x = bx + 2; x < W - bx - 2; x += 5) { const n = 2 + Math.floor(h(x, 1, s) * 8); for (let k = 0; k < n; k++) { t.set(x, eave + 2 + k, k < n - 2 ? rgb("#d4ecfa") : rgb("#9ccbe6")); if (k < n * 0.5) t.set(x + 1, eave + 2 + k, rgb("#8fbddb")); } }
    for (let x = x0 - 6; x < x1 + 6; x++) { if (Math.abs(x - c) < 13) continue; const n = 2 + Math.floor(ruido(x / 6, 2, s) * 7); for (let k = 0; k < n; k++) t.set(x, H - 2 - k, NEVE[k > n - 2 ? 4 : 3 - (h(x, k, s) < 0.2 ? 1 : 0)]); }
  }
  t.contorno(rgb(cont));
  return Object.assign(t.pronto(), meta);
}

// ---------- As casas de cada vila ----------
const CASAS = {
  casaPalha: { s: 141, parede: "tabuas", pp: pal("#80582c", "#a87a48", "#c4965e", "#dcb47e", "#f0d2a0"), telhado: "palha", tp: pal("#7c5618", "#a97c2c", "#cf9f42", "#e8c263", "#f8e08e"), cont: "#38230f", chamine: true,
    jan: { abas: pal("#1e4a2a", "#2f6e3c", "#4a9654", "#6cb870", "#90d08c"), flor: true }, depois: (t, m) => { barril(t, m.x1 - 7, m.yB + 1); moita(t, m.x0 + 3, m.yB + 2, 9, 5, VERDE, rgb("#ff8fb0")); } },
  casaTelha: { s: 143, parede: "reboco", pp: pal("#a88e68", "#cdb48a", "#e6d2ac", "#f4e6c8", "#fdf6e4"), telhado: "telha", tp: pal("#5e1c12", "#93301e", "#bd4a2e", "#da6c48", "#f09a70"), cont: "#2e180e", vigas: true, chamine: true,
    portaCor: pal("#17323a", "#23505a", "#33727c", "#4e969c", "#7cbcbc"), jan: { abas: pal("#16343c", "#235560", "#35747e", "#5a9aa0", "#80b8bc"), flor: true }, depois: (t, m) => { moita(t, m.x1 - 2, m.yB + 2, 10, 6, VERDE, rgb("#ffd34a")); moita(t, m.x0 + 1, m.yB + 2, 7, 8); } },
  casaNeve: { s: 11, parede: "toras", pp: pal("#2e1a0c", "#55341a", "#7c5028", "#a2713c", "#c6945a"), telhado: "tabuas", neve: true, chamine: true, pedraCh: pal("#36363e", "#565862", "#7a7d88", "#a2a6b0", "#ccd0d8"),
    tp: pal("#331e10", "#55341c", "#76492a", "#94613a", "#b58252"), jan: { neve: true }, depois: (t, m) => { // lenha empilhada
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const x = m.x0 - 5 + i * 6 + r * 3, y = m.yB - 2 - r * 5; t.el(x, y, 3.2, 3, MAD[1]); t.el(x, y, 2.2, 2, MAD[4]); t.set(x, y, MAD[2]); } lampiao(t, m.x1 - 5, m.yP + 14); } },
  casaMusgo: { s: 21, parede: "tabuasPe", pp: pal("#1c1008", "#372112", "#50331d", "#6c482a", "#8a623c"), telhado: "palha", tp: pal("#12260f", "#224a1f", "#386a2e", "#548c3e", "#84b458"), cont: "#090c06",
    jan: {}, depois: (t, m) => { // trepadeiras, cogumelos e lanterna
      for (let i = 0; i < 26; i++) { const x = 4 + h(i, 1, 22) * (t.w - 8), y = m.cume + 6 + h(i, 2, 22) * (m.eave - m.cume - 10); if (t.tem(x, y)) moita(t, x, y + 3, 2 + h(i, 3, 22) * 4, i, pal("#1c3d16", "#33661f", "#56902e", "#80b844", "#b0dc6c")); }
      for (let x = 5; x < t.w - 5; x += 4) { const n = Math.floor(h(x, 4, 22) * 15); for (let k = 0; k < n; k++) { t.set(x + Math.round(Math.sin(k * 0.6 + x)), m.eave + 3 + k, VERDE[2 + (k % 3 === 0)]); if (k % 4 === 1) t.set(x + 1, m.eave + 3 + k, VERDE[4]); } }
      for (const [x, r] of [[m.x0 - 1, 5], [m.x0 + 8, 3.4], [m.x1 - 3, 4.4]]) { t.ret(x - 1, m.yB - r * 1.2, 3, r * 1.2 + 1, rgb("#f0e4cc")); t.el(x, m.yB - r * 1.3, r, r * 0.75, (px, py) => (h(px >> 1, py >> 1, 4) < 0.18 ? rgb("#fff4e4") : tom(rgb("#d83a30"), px < x ? 1.15 : 0.8))); }
      lampiao(t, m.x1 - 5, m.yP + 14); } },
  casaBrasa: { s: 145, parede: "blocos", pp: pal("#150c0b", "#33241f", "#523d35", "#735950", "#97796c"), telhado: "placas", tp: pal("#120e12", "#272229", "#3e3740", "#584f58", "#7c7078"), mold: pal("#0e0807", "#2a1a16", "#45302a", "#694c40", "#8f6b5a"), cont: "#080404", chamine: true,
    pedraPe: pal("#120b0a", "#2c201d", "#44332e", "#614b43", "#826a5e"), portaCor: pal("#3a1408", "#6a2a12", "#94431f", "#ba6430", "#dc8a4c"), depois: (t, m) => { // rachaduras em brasa e a forja
      for (let i = 0; i < 7; i++) { let x = 14 + h(i, 1, 31) * (t.w - 28), y = m.cume + 8 + h(i, 2, 31) * 34; for (let k = 0; k < 7; k++) { t.set(x, y, k % 3 ? rgb("#e8581c") : rgb("#ffb040")); x += h(i, k, 32) < 0.5 ? 1 : -1; y += h(i, k, 33) < 0.6 ? 1 : 0; } }
      const x = m.x1 - 12; t.ret(x, m.yB - 15, 17, 16, (px, py) => PAREDE.blocos(pal("#120b0a", "#2c201d", "#4a3832", "#6c544a", "#8e7466"), 3)(px * 2, py * 2)); t.el(x + 8.5, m.yB - 5, 5.5, 5, (px, py) => (py > m.yB - 4 ? rgb("#ffe27a") : py > m.yB - 7 ? rgb("#ff9a2e") : rgb("#d8431a")));
      t.ret(m.x0 - 3, m.yB - 8, 13, 3, FERRO[3]); t.ret(m.x0 - 6, m.yB - 8, 4, 2, FERRO[2]); t.ret(m.x0 + 1, m.yB - 5, 5, 3, FERRO[1]); t.ret(m.x0 - 1, m.yB - 2, 9, 3, FERRO[2]); } }, // bigorna
  casaCachoeira: { s: 147, parede: "bambu", pp: pal("#6a5a20", "#98842f", "#bfa94a", "#dccb70", "#f2e8a4"), telhado: "folhas", tp: pal("#163c14", "#2a6824", "#429638", "#68bc50", "#a0e07a"), mold: pal("#2e220c", "#5c4418", "#836526", "#aa8838", "#ccaa56"), cont: "#14220c",
    depois: (t, m) => { for (let x = 3; x < t.w - 3; x += 5) { const n = 5 + Math.floor(h(x, 1, 41) * 8); for (let k = 0; k < n; k++) for (let i = 0; i < 4 - (k * 4) / n; i++) t.set(x + i, m.eave + 1 + k, VERDE[2 + ((i + k) % 3 === 0 ? 1 : 0)]); }
      for (const [x, l] of [[m.x0 - 2, 1], [m.x1 + 1, -1]]) for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.42; t.linha(x, m.yB, x + Math.cos(a) * 14 * l, m.yB + Math.sin(a) * 15, VERDE[2 + (i % 3)], 2); }
      for (const [x, y] of [[m.x0 - 1, m.yB - 12], [m.x1 - 1, m.yB - 9]]) { t.el(x, y, 3.4, 3.4, rgb("#ff5a90")); t.el(x, y, 1.4, 1.4, rgb("#ffe068")); } } },
  casaTrovao: { s: 149, parede: "blocos", pp: pal("#161c22", "#333e48", "#4e5c68", "#6e7f8c", "#9aabb6"), telhado: "placas", tp: pal("#161d28", "#2a3544", "#415064", "#5c6f86", "#8a9fb4"), mold: pal("#0c1014", "#222c36", "#3a4854", "#586a78", "#8094a2"), cont: "#090d12", chamine: false,
    pedraPe: pal("#141a20", "#2c363e", "#44525c", "#60707c", "#8494a0"), portaCor: pal("#12283c", "#1e4260", "#2f6286", "#4a86ac", "#7ab0d0"), depois: (t, m) => { // para-raios com espiral de cobre
      const x = Math.round(t.w * 0.79); t.ret(x, 5, 2, m.cume + 12, FERRO[3]); t.ret(x, 5, 1, m.cume + 12, FERRO[4]); t.el(x + 1, 6, 3, 3, rgb("#ffe45c")); t.el(x, 5, 1.2, 1.2, rgb("#ffffff")); for (let k = 0; k < 4; k++) t.ret(x - 3, 13 + k * 4, 8, 2, rgb(k % 2 ? "#c87a3c" : "#e8a060")); barril(t, m.x0 - 5, m.yB + 1); } },
  casaCristal: { s: 151, parede: "blocos", pp: pal("#4a443e", "#7a7268", "#9c9488", "#beb6aa", "#e0dace"), telhado: "telha", tp: pal("#2c2440", "#4a3e66", "#6a5a8a", "#9080b2", "#bcaedb"), mold: pal("#241e2e", "#42384e", "#62566e", "#887a96", "#b0a4be"), cont: "#1a1622", chamine: true,
    portaCor: pal("#2c1e3c", "#4a3460", "#6a4e86", "#8c70aa", "#b49ace"), depois: (t, m) => { const A = pal("#0e5a78", "#1c8cb0", "#40c4e4", "#90ecff", "#ecffff"), R = pal("#4a1c7c", "#7436b4", "#a064e0", "#cca4ff", "#f6eaff"), K = pal("#7a1c50", "#b43a7c", "#e468a8", "#ffa8d2", "#fff0f8");
      for (const [x, l, a, p] of [[m.x0 - 3, 4, 26, A], [m.x0 + 4, 3, 16, R], [m.x1 - 5, 3, 17, K], [m.x1 + 2, 4, 28, A], [m.x1 - 1, 3, 11, R]]) cristalzinho(t, x, m.yB + 2, l, a, p); cristalzinho(t, m.c - 36, m.cume + 6, 3, 15, R); cristalzinho(t, m.c - 30, m.cume + 7, 2.4, 9, A); } },
};
TELHADO.tabuas = PAREDE.tabuas;

// Casa de adobe (teto reto): serve à vila das Areias e à cura do deserto
const ADOBE = pal("#8a5e32", "#b8864e", "#d4a56c", "#e8c492", "#f8e0b8");
function adobe({ cura = false } = {}) {
  const W = cura ? 87 : 129, H = cura ? 96 : 129, t = new Tinta(W, H), yB = H - 3, c = W / 2;
  const par = (s) => (x, y) => escolhe(ADOBE, 2.6 + (ruido(x / 11, y / 8, s) - 0.5) * 2 + (h(x, y, s) < 0.05 ? -0.9 : 0), x, y, s);
  const bloco = (x0, x1, y0, y1, s) => {
    t.ret(x0, y0, x1 - x0, y1 - y0, par(s)); t.escurece(x0, y0, x1 - x0, y1 - y0, (x) => { const u = (x - x0) / (x1 - x0); return u < 0.06 ? 1.12 : 1.04 - u * 0.24; });
    t.ret(x0 - 2, y0 - 5, x1 - x0 + 4, 7, (x, y) => ADOBE[y === y0 - 5 ? 4 : y > y0 ? 1 : 3]); t.escurece(x0, y0 + 2, x1 - x0, 5, () => 0.74);
    for (const x of [x0 - 2, x1 - 3]) { t.ret(x, y0 - 10, 6, 6, (px, py) => ADOBE[py === y0 - 10 ? 4 : px < x + 2 ? 3 : 2]); } // ameias dos cantos
    for (let x = x0 + 8; x < x1 - 6; x += 11) { t.el(x, y0 + 7, 2, 2, MAD[1]); t.set(x, y0 + 6, MAD[4]); t.escurece(x - 1, y0 + 9, 4, 5, () => 0.78); } // pontas das vigas
    for (let i = 0; i < 3; i++) { const bx = x0 + 6 + h(i, 1, s) * (x1 - x0 - 20), by = y0 + 18 + h(i, 2, s) * (y1 - y0 - 28); for (let r = 0; r < 2; r++) t.ret(bx + r * 3, by + r * 4, 8, 3, rgb(r ? "#b0683c" : "#a05a34")); } // tijolo aparecendo
  };
  if (!cura) { bloco(62, 112, 24, 56, 34); janela(t, 72, 35, 8, 11, MAD); janela(t, 93, 35, 8, 11, MAD, { acesa: false }); }
  const y0 = cura ? 34 : 56; bloco(cura ? 8 : 10, cura ? W - 8 : W - 10, y0, yB, 31);
  const pw = cura ? 17 : 20, pa = cura ? 28 : 36; porta(t, Math.round(c - pw / 2), yB - pa, pw, pa, pal("#3a1a0c", "#66341a", "#8c4e28", "#b0703e", "#d0945c"), MAD);
  const jy = y0 + (cura ? 18 : 24); for (const x of cura ? [14, W - 22] : [20, W - 32]) janela(t, x, jy, cura ? 8 : 12, cura ? 10 : 14, MAD, { acesa: x < c });
  const tw = cura ? 17 : 23, ty = yB - pa - 11; // toldo
  t.poli([[c - tw + 3, ty], [c + tw - 3, ty], [c + tw + 2, ty + 11], [c - tw - 2, ty + 11]], (x, y) => { const f = Math.floor((x - c + 60) / 6) % 2; return tom(rgb(f ? "#fff6e8" : "#d63438"), 1.08 - (y - ty) * 0.025); });
  for (let x = Math.round(c - tw - 2); x < c + tw + 2; x++) { const f = Math.floor((x - c + 60) / 6), k = ((x - c + 60) % 6 + 6) % 6, n = k < 1 || k > 4 ? 1 : 3; for (let j = 0; j < n; j++) t.set(x, ty + 11 + j, tom(rgb(f % 2 ? "#e8dccc" : "#a8242a"), 1)); }
  t.escurece(c - tw, ty + 14, tw * 2, 6, () => 0.72);
  if (cura) { t.ret(c - 14, y0 - 13, 28, 14, ADOBE[2]); t.ret(c - 14, y0 - 13, 28, 1, ADOBE[4]); cruz(t, c, y0 - 9, 9); pote(t, W - 12, yB + 1, 5, rgb("#b4602e")); }
  else {
    pote(t, 14, yB + 1, 7, rgb("#b4602e")); pote(t, 26, yB + 1, 5, rgb("#8f4a24")); pote(t, W - 15, yB + 1, 8, rgb("#3f7f8c"));
    t.ret(30, 44, 22, 4, MAD[3]); t.ret(31, 46, 20, 22, (x, y) => rgb(y % 7 === 0 ? "#f4d06a" : (x + (y % 7 < 3 ? y : -y) + 70) % 6 === 0 ? "#fff0d0" : "#8c2f52")); for (let x = 31; x < 51; x += 2) t.ret(x, 68, 1, 3, rgb("#f4d06a")); // tapete pendurado
    for (let y = 26; y < 58; y++) { t.ret(117, y, 2, 1, MAD[3]); t.ret(108, y, 2, 1, MAD[2]); if (y % 6 === 0) t.ret(109, y, 9, 2, MAD[4]); } // escada
  }
  t.contorno(rgb("#38220e"));
  return t.pronto();
}

// ---------- Centros de cura ----------
const BRANCO = pal("#a89a8c", "#cfc4b4", "#e8e0d2", "#f7f2e8", "#ffffff");
const VIDRO = pal("#1f6a7c", "#3aa4b8", "#74d8e4", "#b4f4f8", "#f0ffff");
const PEQ = { W: 90, H: 105, cruz: true, luzPorta: VIDRO };
const CURAS = {
  casa: { ...PEQ, s: 201, parede: "reboco", pp: BRANCO, telhado: "telha", tp: pal("#6a1018", "#a01e28", "#cc3038", "#e85a58", "#ff948a"), mold: pal("#4a2a24", "#7a4a3c", "#a06e58", "#c49a80", "#e4c4ac"), cont: "#2a1a1e", jan: { flor: true }, depois: (t, m) => { moita(t, m.x0 - 1, m.yB + 2, 6, 5); moita(t, m.x1, m.yB + 2, 7, 6, VERDE, rgb("#ff7a90")); } },
  neve: { ...PEQ, ...pega("casaNeve"), s: 203, depois: (t, m) => lampiao(t, m.x1 - 4, m.yP + 9) },
  musgo: { ...PEQ, ...pega("casaMusgo"), s: 205 },
  planalto: { ...PEQ, ...pega("casaTrovao"), H: 114, s: 207, depois: (t, m) => { const x = 72; t.ret(x, 5, 2, m.cume, FERRO[4]); t.el(x + 1, 5, 2.6, 2.6, rgb("#dff6ff")); for (let k = 0; k < 3; k++) t.ret(x - 2, 12 + k * 4, 6, 2, rgb("#d08a4c")); m.meta.ponta = [24, 1.3]; } },
  palafita: { ...PEQ, ...pega("casaCachoeira"), H: 120, s: 209, sobe: 16, semPe: true, telhado: "palha", tp: pal("#7c5618", "#a97c2c", "#cf9f42", "#e8c263", "#f8e08e"),
    antes: (t, m) => { for (const x of [m.x0 + 2, m.x0 + 20, m.x1 - 24, m.x1 - 6]) t.ret(x, m.yB, 5, 18, (px) => MAD[3 - Math.floor((px - x) / 2)]); },
    depois: (t, m) => { t.ret(m.x0 - 6, m.yB, m.x1 - m.x0 + 12, 5, (x, y) => (x % 9 === 0 ? MAD[0] : MAD[y === m.yB ? 4 : 2])); for (let k = 0; k < 4; k++) t.ret(m.c - 9, m.yB + 5 + k * 3.4, 18, 2, MAD[4 - (k % 2)]); t.ret(m.c - 10, m.yB + 4, 2, 13, MAD[1]); t.ret(m.c + 8, m.yB + 4, 2, 13, MAD[1]); } },
  vulcao: { ...PEQ, ...pega("casaBrasa"), s: 211, telhado: "metal", tp: pal("#2c3038", "#4c525e", "#737b88", "#9ea6b4", "#d8dee8"), chamine: false, luzPorta: pal("#0e5a40", "#1f9468", "#4ad8a0", "#9cf8cc", "#eafff4"),
    antes: (t, m) => rochedo(t, 45, 104, 43, 86, pal("#181010", "#30221f", "#4a3832", "#68524a", "#8a7064"), 71),
    depois: (t, m) => { t.el(m.x1 - 1, m.yB - 3, 9, 4, FERRO[2]); t.el(m.x1 - 1, m.yB - 4, 7, 2.6, rgb("#5cbcf4")); t.ret(m.x1 - 4, m.yB - 5, 4, 1, rgb("#dcf4ff")); m.meta.luz = [[14, (m.yB - 20) / 3], [15, (m.yB - 14) / 3], [14, (m.yB - 9) / 3]]; } },
  rochedo: { ...PEQ, ...pega("casaCristal"), s: 213, chamine: false, antes: (t, m) => rochedo(t, 45, 104, 44, 96, pal("#3a352f", "#5e574f", "#827a70", "#a89f93", "#cfc7ba"), 73),
    depois: (t, m) => { cristalzinho(t, m.x0 - 3, m.yB + 2, 4, 24, pal("#0e5a78", "#1c8cb0", "#40c4e4", "#90ecff", "#ecffff")); cristalzinho(t, m.x1 + 2, m.yB + 2, 4, 28, pal("#4a1c7c", "#7436b4", "#a064e0", "#cca4ff", "#f6eaff")); cristalzinho(t, m.x1 - 5, m.yB + 2, 3, 14, pal("#7a1c50", "#b43a7c", "#e468a8", "#ffa8d2", "#fff0f8")); } },
  fogo: { ...PEQ, ...pega("casaBrasa"), H: 117, s: 215, sobe: 12, pp: pal("#2a1c18", "#4e3e38", "#74625a", "#988478", "#bca898"), depois: (t, m) => { // fosso de água na frente
    const A = pal("#143c78", "#2460ac", "#3e88d8", "#7cbcf4", "#d8f0ff"); t.ret(1, m.yB + 1, t.w - 2, 12, (x, y) => escolhe(A, 1.8 + Math.sin(x * 0.3 + y * 1.4) * 1.3 + (y === m.yB + 1 ? 1.4 : 0), x, y, 6)); t.ret(m.c - 11, m.yB, 22, 13, (x, y) => PAREDE.blocos(pal("#3a302c", "#645850", "#8a7c72", "#aea094", "#d0c4b8"), 8)(x, y * 2)); m.meta.agua = { x: 0, y: (m.yB + 5) / 3, w: 27 }; } },
};
function pega(n) { const { depois, ...r } = CASAS[n]; return r; }
function curaEspiritual() { // santuário: portal vermelho de telhado curvo, com lanternas de chama azul
  const W = 99, H = 108, t = new Tinta(W, H), c = W / 2, yB = H - 4, V = pal("#4a1220", "#7c2434", "#b03c4c", "#d8606a", "#f49a9a"), A = pal("#1c2440", "#303e62", "#4a5c88", "#6e84b0", "#a4b8d8"), M = pal("#7c6248", "#a88a68", "#cdb490", "#e6d4b4", "#f8eed8");
  t.ret(11, yB - 5, W - 22, 7, (x, y) => PAREDE.blocos(pal("#3c4456", "#5e687c", "#8490a4", "#a8b4c6", "#d2dcea"), 4)(x, y * 2)); t.ret(5, yB - 1, W - 10, 4, (x, y) => rgb(y === yB - 1 ? "#c4d0de" : "#66728a"));
  t.ret(19, 48, W - 38, yB - 53, PAREDE.tabuasPe(M, 3)); t.escurece(19, 48, W - 38, 14, (x, y) => 0.6 + (y - 48) * 0.028);
  for (const x of [17, W - 23]) t.ret(x, 44, 6, yB - 49, (px) => V[3 - Math.floor((px - x) / 2)]);
  for (const x of [28, W - 40]) t.ret(x, 60, 12, 20, (px, py) => ((px - x) % 4 === 0 || (py - 60) % 5 === 0 ? M[0] : rgb("#ffeec0"))); // painéis de papel
  porta(t, c - 9, yB - 34, 17, 29, V, pal("#241420", "#3e2434", "#5c3a4a", "#7c5666", "#a07a88"), { luz: VIDRO });
  const beira = (x) => 46 - Math.pow(Math.abs(x - c) / 46, 3) * 12; // telhado curvo, de pontas levantadas
  for (let x = 2; x < W - 2; x++) { const u = Math.abs(x - c), y0 = 17 + Math.max(0, u - 24) * 0.72, y1 = beira(x); const f = TELHADO.telha(A, 5); for (let y = Math.round(y0); y < y1; y++) t.set(x, y, tom(f(x, y), 1.12 - x / W * 0.3)); for (let k = 0; k < 3; k++) t.set(x, y1 + k, V[k === 0 ? 4 : k === 1 ? 2 : 0]); }
  t.ret(23, 13, W - 46, 5, (x, y) => V[y === 13 ? 4 : y < 16 ? 2 : 0]); for (const [x, l] of [[23, -1], [W - 24, 1]]) t.linha(x, 14, x + l * 6, 8, V[3], 3);
  cruz(t, c, 32, 9);
  const lanternas = [];
  for (const x of [10, W - 10]) { t.linha(x, 40, x, 49, FERRO[1]); t.el(x, 57, 6, 8, (px, py) => (Math.round(py) % 4 === 0 ? rgb("#3a9cb4") : rgb(px < x + 1 ? "#d8ffff" : "#7eeefc"))); t.ret(x - 3, 48, 7, 2, FERRO[1]); t.ret(x - 3, 64, 7, 2, FERRO[1]); t.ret(x, 66, 1, 6, V[3]); lanternas.push([x / 3 - 1, 17.5]); }
  t.contorno(rgb("#12122a"));
  return Object.assign(t.pronto(), { lanternas });
}

// ---------- Pedra ----------
function rochedo(t, cx, y, r, a, p, s) { // massa de rocha com facetas
  const g = (x, yy) => Math.abs(ruido((x + yy * 0.4) / 11, yy / 14, s) - 0.5) * 3 + ruido(x / 4, yy / 4, s + 1) * 0.8;
  for (let yy = y - a; yy < y; yy++) for (let x = cx - r; x <= cx + r; x++) {
    const u = (x - cx) / r, v = (y - yy) / a, lim = 1 - Math.pow(Math.abs(u), 2.4) + (ruido(x / 5, 1, s) - 0.5) * 0.16;
    if (v > lim) continue;
    t.set(x, yy, escolhe(p, 2.1 - u * 1.1 + (g(x, yy) - g(x + 2, yy + 2)) * 2.4 + (v > lim - 0.05 ? 0.9 : 0) - (v < 0.1 ? 0.6 : 0), x, yy, s));
  }
}
function poco(estilo) {
  const W = 57, H = 75, t = new Tinta(W, H), c = W / 2, yB = H - 3, ar = estilo === "areia";
  const p = ar ? pal("#8a5e32", "#b8864e", "#d4a56c", "#e8c492", "#f8e0b8") : pal("#3c3b40", "#5e5d64", "#84838a", "#a9a8ae", "#d0cfd4");
  t.ret(9, 24, 4, 34, (x) => MAD[3 - ((x - 9) >> 1)]); t.ret(W - 13, 24, 4, 34, (x) => MAD[2 - ((x - W + 13) >> 1)]);
  t.ret(11, 30, W - 22, 4, (x, y) => MAD[4 - (y - 30)]); for (let x = 22; x < 35; x++) t.ret(x, 29, 1, 6, rgb(x % 2 ? "#d8bc88" : "#a88a58")); // corda enrolada
  t.linha(W - 11, 32, W - 5, 32, FERRO[3], 2); t.linha(W - 5, 32, W - 5, 38, FERRO[2], 2); t.linha(c, 34, c, 44, rgb("#c8ac78"));
  t.ret(c - 5, 44, 10, 9, (x, y) => (y === 46 || y === 51 ? FERRO[3] : MAD[x < c - 1 ? 4 : 2])); // balde
  t.el(c, 57, 22, 6, p[3]); t.el(c, 57, 17, 4, rgb("#0e1830")); t.el(c, 58, 14, 2.4, rgb("#23508c")); t.ret(c - 8, 57, 7, 1, rgb("#7cb8e8"));
  const pedra = PAREDE.blocos(p, 12); for (let x = 7; x < W - 7; x++) { const u = (x + 0.5 - c) / 22, y0 = 57 + Math.sqrt(Math.max(0, 1 - u * u)) * 6; for (let y = Math.round(y0); y < yB - 5 + Math.sqrt(Math.max(0, 1 - u * u)) * 5; y++) t.set(x, y, tom(pedra(x, y), (u < -0.5 ? 1.12 : u > 0.4 ? 0.7 : 0.95) * (y < y0 + 2 ? 1.2 : 1))); }
  const tp = ar ? null : TELHADO.telha(pal("#4a2410", "#74401e", "#9a5c2e", "#bc7c44", "#dca268"), 4);
  t.poli([[c - 14, 5], [c + 14, 5], [W - 2, 26], [2, 26]], (x, y) => tom(tp ? tp(x, y) : rgb(Math.floor(x / 6) % 2 ? "#fff4e4" : "#d63a3e"), 1.12 - (x / W) * 0.32)); t.ret(2, 26, W - 4, 2, MAD[1]); t.ret(c - 15, 4, 30, 2, MAD[4]);
  if (estilo === "neve") { cobertaDeNeve(t, [[c - 14, 5], [c + 14, 5], [W - 2, 26], [2, 26]], 31, 6); t.ret(c - 14, 3, 28, 3, NEVE[4]); for (let x = 7; x < W - 7; x++) if (Math.abs(x - c) > 17 || h(x, 1, 4) < 0.3) t.ret(x, 55, 1, 3, NEVE[4]); for (let x = 5; x < W - 5; x += 5) t.ret(x, 28, 1, 2 + h(x, 2, 4) * 5, rgb("#cfe8f8")); }
  else if (!ar) { for (let i = 0; i < 30; i++) { const x = 8 + h(i, 1, 8) * (W - 16), y = yB - h(i, 2, 8) ** 2 * 12; if (t.tem(x, y)) t.ret(x, y, 2, 1, VERDE[1 + Math.floor(h(i, 3, 8) * 3)]); } }
  t.contorno(rgb(ar ? "#38220e" : "#1a1018"));
  return t.pronto();
}
function bau() {
  const W = 48, H = 39, t = new Tinta(W, H), R = pal("#1e0806", "#401610", "#62261a", "#843a28", "#ac5a40"), O = pal("#6a4408", "#a87818", "#e0ae34", "#ffd968", "#fff6c4");
  t.ret(3, 17, 42, 20, PAREDE.tabuas(R, 3)); t.el(24, 17, 21, 13, (x, y) => (y > 17 ? null : escolhe(R, 3.4 - (17 - y) * -0.02 - (x - 3) * 0.04 + ((x % 7) === 0 ? -1.6 : 0), x, y, 3)));
  for (const x of [7, 36]) t.ret(x, 5, 5, 32, (px, py) => (t.tem(px, py) ? escolhe(FERRO, 3.2 - (px - x) * 0.6 + (py % 8 === 3 && px === x + 2 ? 1.5 : 0), px, py, 2) : null));
  t.ret(3, 16, 42, 4, (x, y) => O[y === 16 ? 3 : y === 19 ? 0 : 2]); t.ret(3, 34, 42, 3, (x, y) => O[y === 34 ? 3 : 1]); t.escurece(3, 20, 42, 5, () => 0.68);
  t.ret(19, 14, 10, 12, (x, y) => O[x === 19 || y === 14 ? 4 : x === 28 || y === 25 ? 1 : 3]); t.ret(23, 18, 2, 4, R[0]); t.el(24, 18, 1.6, 1.6, R[0]);
  t.el(24, 9.5, 4, 3.4, rgb("#efe4cc")); t.ret(22, 12, 5, 2, rgb("#d4c4a4")); t.ret(22, 9, 2, 2, R[0]); t.ret(25, 9, 2, 2, R[0]); // caveirinha
  t.escurece(3, 4, 42, 34, (x) => 1.1 - (x / W) * 0.35); t.contorno(rgb("#0a0404"));
  return t.pronto();
}
const CORES_CRISTAL = [pal("#0e4c68", "#1a7ca4", "#34b8dc", "#8ceeff", "#f0ffff"), pal("#3e1870", "#6a30ac", "#9458dc", "#c89cff", "#f6eaff"), pal("#6a1444", "#a83270", "#dc5c9c", "#ffa0cc", "#fff0f8"), pal("#145038", "#208454", "#40c07c", "#98f8be", "#f0fff6")];
function cristais(i) {
  const W = 66, H = 84, t = new Tinta(W, H), p = CORES_CRISTAL[i], s = i * 7 + 3, yB = H - 6;
  for (const [x, l, a] of [[20, 5, 40], [47, 5.5, 46], [33, 8, 72], [11, 4, 22], [56, 4, 24], [26, 5, 30], [42, 5, 24]]) {
    const k = 0.85 + h(x, 1, s) * 0.25, inc = (x - 33) * 0.16; // os de fora caem para o lado
    const A = a * k, pts = [[x - l, yB], [x - l + inc * 0.7, yB - A * 0.7], [x + inc - l * 0.2, yB - A], [x + l + inc * 0.7, yB - A * 0.62], [x + l, yB]];
    t.poli(pts.map(([a1, b1]) => [a1 + (a1 < x ? -1 : 1), b1 - 1]), p[0]);
    t.poli(pts, (px, py) => { const v = (yB - py) / A, u = (px - x - inc * v) / l; return escolhe(p, (u < -0.3 ? 3.1 : u < 0.25 ? 2.3 : 1.1) + (Math.abs(u + 0.3) < 0.9 / l ? 1.6 : 0) + (v > 0.7 ? 0.7 : 0) - (v < 0.18 ? 0.9 : 0) + (Math.abs(((px + py * 0.8) % 17) - 3) < 1 && u < 0.2 ? 0.8 : 0), px, py, s); });
  }
  for (let x = 3; x < W - 3; x++) { const n = 5 + ruido(x / 4, 1, s) * 7 - Math.abs(x - 33) * 0.13; for (let y = 0; y < n; y++) t.set(x, H - 2 - y, escolhe(pal("#3a352f", "#5e574f", "#827a70", "#a89f93", "#cfc7ba"), 1 + y * 0.35 + (ruido(x / 3, y / 2, s) - 0.5) * 2, x, y, s)); }
  t.contorno(tom(p[0], 0.45)); return Object.assign(t.pronto(), { brilho: [11, 6] });
}
function pararaios() {
  const W = 42, H = 99, t = new Tinta(W, H), p = pal("#12181e", "#2a343e", "#46545f", "#687a86", "#98aab4");
  for (let y = 3; y < H - 1; y++) {
    const v = y / H, m = 1.5 + v * 14 + (ruido(y / 5, 1, 60) - 0.5) * 3 * v, cx = 21 + (ruido(y / 16, 2, 60) - 0.5) * 4;
    for (let x = Math.floor(cx - m); x <= cx + m; x++) { const u = (x - cx) / m, d = ruido((x + y * 0.3) / 4, y / 9, 61) - ruido((x + 2 + y * 0.3) / 4, (y + 2) / 9, 61); t.set(x, y, escolhe(p, 2.2 - u * 1.5 + d * 5 - (v < 0.13 ? 1.6 : 0) - (v > 0.94 ? 0.6 : 0), x, y, 62)); }
  }
  for (const [x0, y0, n] of [[21, 9, 52], [24, 40, 34], [17, 58, 28]]) { let x = x0; for (let k = 0; k < n; k++) { if (h(k, 1, x0) < 0.45) x += h(k, 2, x0) < 0.5 ? 1 : -1; if (t.tem(x, y0 + k)) { t.set(x, y0 + k, rgb(k % 5 ? "#8fd8ec" : "#e8fcff")); if (t.tem(x + 1, y0 + k)) t.escurece(x + 1, y0 + k, 1, 1, () => 0.7); } } } // marcas dos raios
  t.contorno(rgb("#080c10")); return t.pronto();
}
const OBS = pal("#0c070b", "#1e1219", "#34222c", "#513845", "#785868"); // obsidiana
function pilar(sem, quebrado) {
  const hh = quebrado ? 13 : 22, W = 36, H = (hh + 1) * 3, t = new Tinta(W, H), yB = H - 1, runas = [];
  const topo = (x) => (quebrado ? 4 + Math.floor(ruido(x / 5, 1, sem) * 16) : 3);
  for (let x = 7; x < 29; x++) for (let y = topo(x); y < yB; y++) { const u = (x - 18) / 11, canal = (x - 7) % 5 === 4; t.set(x, y, escolhe(OBS, 2.5 - u * 1.4 - (canal ? 1.2 : 0) + (y < topo(x) + 2 ? 1 : 0) + (ruido(x / 3, y / 5, sem) - 0.5) * 1.2, x, y, sem)); }
  const faixa = (y, a, m) => t.ret(18 - m, y, m * 2, a, (x, yy) => escolhe(OBS, 3.4 - (yy - y) * 0.5 - (x - 18 + m) * 0.04, x, yy, 3));
  if (!quebrado) { faixa(1, 4, 16); faixa(5, 3, 13); } faixa(yB - 9, 4, 13); faixa(yB - 5, 5, 16);
  for (let k = 0; k < 4; k++) { const y = 4 + k * 4; if (y > hh - 5 || (quebrado && k === 0)) continue; for (const [dx, dy] of [[0, 0], [1, 1], [0, 2], [-1, 1]]) { runas.push([5.5 + dx, y + dy]); t.ret(16.5 + dx * 3, (y + dy) * 3, 3, 3, rgb("#5c1410")); } }
  let x = 24, y = quebrado ? 14 : 18; for (let k = 0; k < 24; k++) { t.set(x, y, OBS[0]); x += h(k, 1, sem) < 0.5 ? -1 : 0; y++; } // rachadura
  if (quebrado) for (let i = 0; i < 5; i++) { const px = 3 + h(i, 1, sem) * 29; t.el(px, yB - 2, 3, 2.4, OBS[2 + (i % 2)]); }
  t.contorno(rgb("#040205")); return Object.assign(t.pronto(), { runas });
}
function estatua() { // demônio de pedra com asas, chifres e espada, num pedestal
  const W = 60, H = 87, t = new Tinta(W, H), c = 30, yB = H - 2, g = (cx, r) => (x, y) => escolhe(OBS, 2.8 - ((x - cx) / r) * 1.3 + (ruido(x / 3, y / 3, 5) - 0.5) * 1.6, x, y, 5);
  for (const l of [-1, 1]) { t.poli([[c + l * 7, 32], [c + l * 25, 12], [c + l * 28, 36], [c + l * 23, 33], [c + l * 21, 45], [c + l * 16, 39], [c + l * 11, 51]], (x, y) => OBS[l < 0 ? 2 : 1]); for (const [a, b] of [[28, 36], [21, 45], [25, 12]]) t.linha(c + l * 7, 33, c + l * a, b, OBS[3]); }
  t.ret(8, yB - 16, 44, 17, (x, y) => escolhe(OBS, 2.6 - (x - 8) * 0.03 + (y === yB - 16 ? 1.4 : y === yB - 12 ? -1.6 : 0) + (ruido(x / 4, y / 3, 6) - 0.5), x, y, 6)); t.ret(5, yB - 3, 50, 4, OBS[2]); t.ret(5, yB - 3, 50, 1, OBS[4]);
  for (const l of [-1, 1]) { t.poli([[c + l * 2, 52], [c + l * 10, 52], [c + l * 9, 71], [c + l * 3, 71]], g(c + l * 6, 6)); t.poli([[c + l * 8, 30], [c + l * 15, 33], [c + l * 13, 50], [c + l * 8, 50]], g(c + l * 11, 5)); }
  t.poli([[c - 12, 29], [c + 12, 29], [c + 8, 54], [c - 8, 54]], g(c, 12)); t.linha(c, 33, c, 50, OBS[1]); for (const y of [40, 45]) t.linha(c - 6, y, c + 6, y, OBS[1]);
  t.el(c, 21, 7.6, 8.6, g(c, 8)); t.poli([[c - 5, 26], [c + 5, 26], [c, 32]], OBS[1]);
  for (const l of [-1, 1]) { t.linha(c + l * 5, 15, c + l * 12, 10, OBS[4], 3); t.linha(c + l * 12, 10, c + l * 13, 3, OBS[3], 2); t.ret(c + l * 3.5 - 1.5, 20, 3, 2, rgb("#5c1410")); }
  t.ret(c - 1.5, 43, 3, 29, FERRO[2]); t.ret(c - 1.5, 43, 1, 29, FERRO[4]); t.ret(c - 7, 42, 14, 3, FERRO[1]); t.el(c - 3, 41, 3, 3, OBS[3]); t.el(c + 3, 41, 3, 3, OBS[2]);
  t.contorno(rgb("#040205")); return Object.assign(t.pronto(), { runas: [[8.6, 6.6], [10.6, 6.6], [9, 25], [10, 25]] });
}
function placa() {
  const W = 51, H = 45, t = new Tinta(W, H); t.ret(22, 24, 6, 20, (x, y) => escolhe(MAD, 3.4 - (x - 22) * 0.5 + (ruido(x, y / 4, 3) - 0.5), x, y, 3));
  t.poli([[3, 6], [47, 3], [49, 24], [4, 26]], PAREDE.tabuas(pal("#4a2a12", "#7a4e24", "#a87438", "#cc9a58", "#ecc488"), 7)); t.escurece(0, 0, W, 27, (x) => 1.1 - (x / W) * 0.25);
  for (const [y, a, b] of [[9, 10, 40], [15, 13, 36], [19, 10, 30]]) for (let x = a; x < b; x++) if (h(x >> 1, y, 4) < 0.78) t.ret(x, y + (h(x >> 1, 2, y) < 0.4 ? 1 : 0), 1, 2, MAD[0]); // letras gravadas
  for (const [x, y] of [[6, 9], [45, 6], [6, 22], [45, 20]]) t.ret(x, y, 2, 2, FERRO[4]);
  for (let i = 0; i < 14; i++) t.linha(16 + i * 1.5, 43, 14 + i * 1.8 + h(i, 1, 2) * 2, 36 + h(i, 2, 2) * 5, VERDE[1 + (i % 4)]);
  t.contorno(rgb("#241206")); return t.pronto();
}
function mural(cheio) { // quadro de avisos com telhadinho; com bilhete, o papel fica pregado
  const W = 66, H = 63, t = new Tinta(W, H);
  for (const x of [8, 52]) t.ret(x, 14, 6, 48, (a, b) => escolhe(MAD, 3.2 - (a - x) * 0.5 + (ruido(a, b / 4, 3) - 0.5), a, b, 3));
  t.ret(7, 14, 52, 32, (x, y) => escolhe(MAD, 1.4 + (ruido(x / 6, y, 5) - 0.5), x, y, 3)); // moldura
  t.ret(10, 17, 46, 26, (x, y) => escolhe(pal("#6e4826", "#946436", "#b88850", "#cc9f66", "#dcb684"), 2.1 + (h(x, y, 8) - 0.5) * 1.5 + (ruido(x / 5, y / 5, 9) - 0.5), x, y, 1)); // cortiça
  t.escurece(10, 17, 46, 5, () => 0.78);
  t.poli([[0, 14], [7, 3], [59, 3], [66, 14]], (x, y) => escolhe(pal("#4a1c14", "#74301e", "#9c4630", "#c0624a", "#dc8a6c"), 3.2 - (y - 3) * 0.16 - ((x + (y >> 2) * 4) % 9 === 0 || (y - 3) % 4 === 3 ? 1.4 : 0), x, y, 2)); // telhas
  const folha = (x, y, w, hh, cor, linhas) => { t.ret(x + 1, y + 1, w, hh, rgb("#5e3c1e")); t.ret(x, y, w, hh, rgb(cor)); t.ret(x, y + hh - 1, w, 1, rgb("#cdbd94")); for (let i = 0; i < linhas; i++) for (let k = 0; k < w - 5; k++) if (h(k >> 1, i, x) < 0.8) t.set(x + 2 + k, y + 4 + i * 3, rgb("#8a745c")); t.ret(x + (w >> 1) - 1, y - 1, 3, 3, rgb("#c8323a")); t.set(x + (w >> 1) - 1, y - 1, rgb("#ff9a94")); };
  if (cheio) folha(23, 20, 20, 20, "#fbf2d8", 5);
  else for (const [x, y] of [[15, 21], [49, 22], [32, 36]]) { t.ret(x, y, 2, 2, FERRO[4]); t.set(x + 1, y + 1, FERRO[1]); } // só as tachinhas
  for (const x of [8, 52]) for (let i = 0; i < 9; i++) t.linha(x - 2 + i * 1.3, 61, x - 4 + i * 1.6 + h(i, x, 2) * 2, 54 + h(i, x, 3) * 4, VERDE[1 + (i % 4)]);
  t.contorno(rgb("#241206")); return t.pronto();
}
const GRANITO = pal("#28272c", "#504e4c", "#76736e", "#9c9992", "#c6c3ba");
function menir(i) { // mesmos símbolos do desenho antigo, agora gravados numa pedra de verdade
  const semente = 500 + i * 11, hh = 20 + Math.floor(h(semente, 1) * 5), W = 39, H = hh * 3 + 6, t = new Tinta(W, H), inc = h(semente, 2) < 0.5 ? 0 : 3, simbolos = [];
  for (let y = 2; y < H - 1; y++) { const v = y / H, m = Math.min(13, 4 + Math.sqrt(y) * 2.2) + v * 2 + (ruido(y / 6, 1, semente) - 0.5) * 3, cx = 19 + inc * (1 - v); for (let x = Math.ceil(cx - m); x < cx + m; x++) { const u = (x - cx) / m, d = ruido(x / 5, y / 7, semente) - ruido((x + 2) / 5, (y + 2) / 7, semente); let c = escolhe(GRANITO, 2.3 - u * 1.2 + d * 5 + (h(x, y, semente) < 0.06 ? -1 : 0), x, y, 1); if (v > 0.62 && ruido(x / 4, y / 4, semente + 4) < (v - 0.55) * 1.5) c = escolhe(VERDE, 2.2 - u + (h(x, y, 5) - 0.5) * 2, x, y, 2); t.set(x, y, c); } }
  const D = [[[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]], [[1, 0], [0, 1], [2, 1], [1, 2], [1, 1]], [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2], [1, 1]], [[1, 0], [1, 1], [1, 2], [0, 1], [2, 1]]];
  for (let k = 0; k < 2; k++) for (const [dx, dy] of D[Math.floor(h(semente, 10 + k) * D.length)]) { const x = 5 + inc / 6 + dx, y = 7 + k * 6 + dy; simbolos.push([x, y]); t.ret(x * 3, y * 3, 3, 3, rgb("#38363a")); t.ret(x * 3, y * 3 + 2, 3, 1, GRANITO[4]); }
  t.contorno(rgb("#1c1b20")); return Object.assign(t.pronto(), { simbolos });
}
function altar() {
  const W = 66, H = 45, t = new Tinta(W, H), simbolos = [];
  t.ret(6, 20, 54, 23, (x, y) => tom(PAREDE.blocos(GRANITO, 3)(x, y), 0.82)); t.ret(3, 38, 60, 6, (x, y) => escolhe(GRANITO, y === 38 ? 3.6 : 1.8, x, y, 2)); t.el(33, 14, 31, 11, GRANITO[1]); t.el(33, 12, 31, 10.5, (x, y) => escolhe(GRANITO, 3 - (x - 33) * 0.02 + (ruido(x / 5, y / 3, 7) - 0.5) * 1.5, x, y, 7));
  t.escurece(6, 24, 54, 4, () => 0.7);
  for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283; t.set(33 + Math.cos(a) * 21, 12 + Math.sin(a) * 7, GRANITO[0]); }
  for (const [dx, dy] of [[-2, 0], [2, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [0, 0]]) { simbolos.push([10.5 + dx * 1.6, 3.6 + dy * 0.9]); t.ret(31.5 + dx * 4.8, 11 + dy * 2.7, 3, 2, rgb("#3a383c")); }
  for (let x = 4; x < 62; x++) { const n = ruido(x / 4, 1, 9) * 12; for (let k = 0; k < n; k++) if (h(x, k, 9) < 0.75) t.set(x, 43 - k, VERDE[1 + Math.floor(h(x, k, 3) * 3)]); }
  t.contorno(rgb("#1c1b20")); return Object.assign(t.pronto(), { simbolos });
}

// ---------- Castelo (o mesmo tamanho e as mesmas janelas do antigo: a varanda do Rei não muda de lugar) ----------
function castelo() {
  const W = 336, H = 372, t = new Tinta(W, H), c = W / 2, P = pal("#10080d", "#271620", "#3e2632", "#593a49", "#80586a"), R = pal("#2c0608", "#5a0f12", "#8a1c1e", "#b43632", "#e06a58"), O = pal("#6a4408", "#a87818", "#e0ae34", "#ffd968", "#fff6c4"), OSSO = pal("#6c5c48", "#a29278", "#cdbfa2", "#e8dcc4", "#fbf4e4");
  const pedra = (s) => { const f = (x, y) => { const r = Math.floor(y / 12), fy = y - r * 12, dx = x + (r % 2) * 11, id = Math.floor(dx / 22), fx = dx - id * 22; if (fy === 11 || fx === 21) return P[0]; return escolhe(P, 2 + (h(id, r, s) - 0.5) * 1.5 + (fy === 0 || fx === 0 ? 1 : fy === 10 || fx === 20 ? -0.9 : 0) + (ruido(x / 5, y / 5, s) - 0.5) * 1.4, x, y, s); }; return f; };
  const muro = (x, y, w, a, s, redondo) => { t.ret(x, y, w, a, pedra(s)); t.escurece(x, y, w, a, (px) => { const u = (px - x) / w; return redondo ? 0.62 + 0.62 * Math.sin(Math.min(1, u * 0.9 + 0.25) * 3.14159) : 1.04 - u * 0.14; }); };
  const ameias = (x, y, w, s) => { t.ret(x - 2, y, w + 4, 5, (px, py) => P[py === y ? 4 : py === y + 4 ? 0 : 3]); for (let k = x - 2; k < x + w - 6; k += 17) t.ret(k, y - 12, 11, 12, (px, py) => (py === y - 12 ? P[4] : px < k + 3 ? P[3] : px > k + 8 ? P[1] : P[2])); t.escurece(x, y + 5, w, 9, () => 0.62); };
  const cone = (cx, y0, y1, m, s) => { const f = TELHADO.telha(R, s); for (let y = y0; y < y1; y++) { const v = (y - y0) / (y1 - y0), k = m * (v ** 1.25 * 0.92 + v * 0.08) + 1; for (let x = Math.ceil(cx - k); x < cx + k; x++) t.set(x, y, tom(f(x, y), 1.28 - ((x - cx + k) / (2 * k)) * 0.72)); } t.ret(cx - m - 1, y1, m * 2 + 2, 4, (x, y) => P[y === y1 ? 4 : 1]); };
  // menagem, muralha e torres
  muro(108, 54, W - 216, 98, 50); ameias(108, 54, W - 216, 1); cone(c, 7, 52, 63, 4);
  t.ret(c - 2, 0, 5, 10, O[3]); t.el(c, 5, 5, 4, O[2]); t.el(c - 1, 4, 2, 1.6, O[4]);
  muro(42, 132, W - 84, H - 132, 51); ameias(42, 132, W - 84, 2);
  for (const x of [84, W - 100]) { t.ret(x, 137, 16, H - 137, (px, py) => tom(pedra(55)(px, py), px < x + 4 ? 1.4 : px > x + 12 ? 0.72 : 1.12)); t.escurece(x + 16, 140, 6, H - 140, () => 0.68); } // contrafortes
  for (const tx of [0, W - 78]) {
    muro(tx + 2, 66, 74, H - 66, 52, true);
    for (const y of [150, 252]) { t.ret(tx, y, 78, 7, (x, yy) => P[yy === y ? 4 : yy > y + 4 ? 0 : 3]); t.escurece(tx + 2, y + 7, 74, 7, () => 0.65); }
    cone(tx + 39, 2, 70, 41, 6 + tx); t.escurece(tx + 2, 74, 74, 12, () => 0.55);
    for (const l of [-1, 1]) for (let k = 0; k < 26; k++) { const a = k / 26, r = 4 * (1 - a) + 1; t.el(tx + 39 + l * (36 - a * 2 + Math.sin(a * 2.4) * 4), 68 - k * 1.25, r, r, OSSO[l < 0 ? 3 : 2]); } // chifres
    t.ret(tx + 34, H - 14, 10, 14, P[1]);
  }
  for (const x of [118, W - 132]) { t.ret(x, 150, 1, 1, P[1]); }
  // janelas em arco (o fogo de dentro é animado pelo mapa)
  for (const [jx, jy] of [[11, 36], [11, 60], [99, 36], [99, 60], [44, 26], [66, 26], [40, 52], [70, 52]]) {
    const x = jx * 3, y = jy * 3; t.el(x + 3, y, 7, 8, P[3]); t.ret(x - 4, y, 14, 13, P[3]); t.el(x + 3, y, 5, 6, P[0]); t.ret(x - 2, y, 10, 11, P[0]); t.ret(x, y, 6, 9, (px, py) => rgb(py > y + 5 ? "#e0601c" : "#8a2410")); t.ret(x - 6, y + 12, 18, 3, (px, py) => P[py === y + 12 ? 4 : 1]);
  }
  // estandartes
  for (const bx of [24, W / 3 - 30]) {
    const x = bx * 3; t.ret(x - 3, 146, 24, 4, OSSO[2]); t.el(x - 4, 148, 3, 3, O[3]); t.el(x + 22, 148, 3, 3, O[2]);
    for (let px = 0; px < 18; px++) for (let y = 150; y < 203 + (px < 9 ? px : 17 - px); y++) t.set(x + px, y, escolhe(R, 2.4 + Math.sin(px * 0.7 + y * 0.03) * 0.9 - (px > 13 ? 0.6 : 0), px, y, 3));
    for (let y = 150; y < 203; y++) { t.set(x + 1, y, O[2]); t.set(x + 16, y, O[1]); }
    for (const l of [-1, 1]) { t.linha(x + 9 + l * 1, 176, x + 9 + l * 5, 172, O[3], 2); t.linha(x + 9 + l * 5, 172, x + 9 + l * 5, 166, O[4], 2); } t.el(x + 9, 178, 3.4, 4, O[3]); t.set(x + 8, 178, R[0]); t.set(x + 10, 178, R[0]);
  }
  // varanda do Rei
  const vy = 252; t.el(c, vy - 38, 24, 20, P[3]); t.ret(c - 24, vy - 38, 48, 38, P[3]); t.el(c, vy - 37, 19, 16, rgb("#12060b")); t.ret(c - 19, vy - 37, 38, 37, (x, y) => escolhe(pal("#0c0408", "#1e090f", "#3c1014", "#5e1c18", "#8a3020"), ((y - vy + 37) / 37) * 1.6, x, y, 5));
  for (const l of [-1, 1]) t.poli([[c + l * 19, vy - 50], [c + l * 8, vy - 50], [c + l * 13, vy - 28], [c + l * 14, vy], [c + l * 19, vy]], (x, y) => escolhe(R, 2 + Math.sin(x * 0.9) * 1.2, x, y, 4)); // cortinas
  t.ret(c - 37, vy, 74, 9, (x, y) => P[y === vy ? 4 : y > vy + 6 ? 0 : 3]); for (let x = c - 34; x < c + 33; x += 8) { t.ret(x, vy - 12, 4, 12, (px) => P[px === x ? 4 : 2]); t.el(x + 2, vy - 6, 3, 3, P[3]); } t.ret(c - 37, vy - 15, 74, 4, (x, y) => O[y === vy - 15 ? 3 : 1]);
  for (const x of [c - 28, c + 22]) t.poli([[x, vy + 9], [x + 8, vy + 9], [x + 4, vy + 20]], P[2]); t.escurece(c - 36, vy + 9, 72, 9, () => 0.6);
  // portão em arco com grade de ferro, caveira e tochas
  const gy = 288; t.el(c, gy + 30, 39, 40, P[3]); t.ret(c - 39, gy + 30, 78, H - gy - 30, P[3]); for (let k = 0; k < 13; k++) { const a = Math.PI + (k / 12) * Math.PI; t.linha(c + Math.cos(a) * 31, gy + 30 + Math.sin(a) * 31, c + Math.cos(a) * 39, gy + 30 + Math.sin(a) * 40, P[0]); }
  const vao = (x, y) => ((x - c + 90) % 12 < 3 ? FERRO[(x - c + 90) % 12 === 0 ? 3 : 1] : (y - gy + 60) % 14 < 3 ? FERRO[2] : escolhe(pal("#0c0204", "#26060a", "#4a0c0c", "#7a1c10", "#b03c18"), ((y - gy) / 84) * 2, x, y, 5)); t.el(c, gy + 30, 30, 30, vao); t.ret(c - 30, gy + 30, 60, H - gy - 30, vao);
  t.el(c, gy - 8, 10, 9, OSSO[3]); t.ret(c - 6, gy - 2, 12, 6, OSSO[2]); for (const l of [-1, 1]) { t.el(c + l * 4, gy - 8, 2.6, 3, R[0]); t.linha(c + l * 8, gy - 13, c + l * 17, gy - 19, OSSO[3], 3); t.linha(c + l * 17, gy - 19, c + l * 19, gy - 28, OSSO[2], 2); } for (let x = -4; x < 6; x += 3) t.ret(c + x, gy + 1, 1, 3, R[0]);
  for (const x of [c - 54, c + 54]) { t.ret(x - 2, 322, 4, 16, FERRO[2]); t.ret(x - 5, 318, 10, 4, FERRO[3]); t.poli([[x - 5, 318], [x + 5, 318], [x + 2, 308], [x, 300], [x - 3, 309]], (px, py) => rgb(py > 313 ? "#fff0a0" : py > 307 ? "#ffa83a" : "#e8501c")); }
  for (let i = 0; i < 16; i++) { let x = 50 + h(i, 1, 9) * 236, y = 150 + h(i, 2, 9) * 190; for (let k = 0; k < 14; k++) { t.escurece(x, y, 2, 1, () => 0.55); x += h(i, k, 8) < 0.5 ? 1 : -1; y += 1; } } // rachaduras
  t.contorno(rgb("#040205")); return t.pronto();
}

// ---------- Fósseis do deserto ----------
const OSSO = pal("#7c6240", "#ac9468", "#d2c096", "#ece0c0", "#fdf8e6");
function fossil(tipo, enterrado) {
  const W = 192, H = 102, t = new Tinta(W, H), cx = 96, cy = 72, A = pal("#b08a48", "#c49e58", "#d6b26a", "#e4c480", "#f2d89c");
  const osso = (x0, y0, x1, y1, e0, e1, cur = 0) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 2; for (let k = 0; k <= n; k++) { const u = k / n, r = e0 + (e1 - e0) * u, x = x0 + (x1 - x0) * u + Math.sin(u * 3.1416) * cur, y = y0 + (y1 - y0) * u; t.el(x, y, r, r, (px, py) => escolhe(OSSO, 2.7 - ((px - x) + (py - y)) / r * 1.1 + (h(px, py, 3) < 0.06 ? -1.2 : 0), px, py, 3)); } };
  for (let y = -21; y < 22; y++) { const w = 90 * Math.sqrt(1 - (y / 22) ** 2); for (let x = -w; x < w; x++) if (Math.hypot(x / 90, y / 22) < 0.8 + ruido(x / 7, y / 4, 4) * 0.22) t.set(cx + x, cy + y, escolhe(A, 1.7 + (y < -12 ? -0.9 : 0) + Math.sin(y * 0.9 + ruido(x / 14, y / 9, 5) * 6) * 0.8, x + 200, y + 50, 5)); }
  const base = t; // a areia não leva contorno; os ossos sim
  const o = new Tinta(W, H); const pinta = (fn) => { const g = t.d; t.d = o.d; fn(); t.d = g; };
  pinta(() => {
    if (tipo === "costelas") { for (let k = 0; k < 13; k++) osso(cx - 60 + k * 10, cy, cx - 53 + k * 10, cy, 3.6, 3.6); for (let k = 0; k < 7; k++) { const x = cx - 54 + k * 18, a = 52 - Math.abs(k - 3) * 8; osso(x, cy, x + 5, cy - a, 3, 1.3, 11); } }
    else if (tipo === "cranio") { t.el(cx - 6, cy - 16, 33, 19, (x, y) => escolhe(OSSO, 3 - (x - cx) * 0.02 - (y - cy + 16) * 0.06, x, y, 3)); t.poli([[cx + 16, cy - 26], [cx + 54, cy - 13], [cx + 54, cy - 3], [cx + 14, cy + 2]], (x, y) => escolhe(OSSO, 2.8 - (y - cy + 14) * 0.07, x, y, 3)); osso(cx - 26, cy - 28, cx - 66, cy - 48, 5, 1.2, -5); osso(cx - 20, cy - 31, cx - 40, cy - 60, 4, 1, -5);
      t.el(cx + 4, cy - 20, 7, 6, rgb("#33230f")); t.el(cx + 46, cy - 12, 2.6, 2, rgb("#33230f")); t.linha(cx + 14, cy - 5, cx + 53, cy - 6, OSSO[0]); for (let k = 0; k < 9; k++) t.poli([[cx + 16 + k * 4, cy - 5], [cx + 20 + k * 4, cy - 5], [cx + 18 + k * 4, cy + 3]], OSSO[4]); }
    else if (tipo === "presa") { for (let s = 0; s < 80; s++) { const u = s / 80, x = cx - 36 + s * 0.95, y = cy + 2 - Math.sin(u * 2.4) * 54, r = 8.5 * (1 - u) + 1.4; t.el(x, y, r, r, (px, py) => escolhe(OSSO, 2.8 - (px - x + py - y) / r + (s % 13 === 0 ? -0.9 : 0), px, py, 3)); } }
    else if (tipo === "asa") { osso(cx - 54, cy + 2, cx - 20, cy, 4.5, 4); for (let k = 0; k < 5; k++) { const a = -2.75 + k * 0.42, x = cx - 20 - Math.cos(a) * 58, y = cy + Math.sin(a) * 60 * 0.95; osso(cx - 20, cy, (cx - 20 + x) / 2, (cy + y) / 2, 2.6, 2.2); osso((cx - 20 + x) / 2, (cy + y) / 2, x, y, 2.8, 0.9, 5); } }
    else { const n = tipo === "cauda" ? 16 : 12; for (let k = n - 1; k >= 0; k--) { const u = k / n, x = cx - 76 + k * (tipo === "cauda" ? 9.6 : 13), y = cy + Math.sin(k * 0.5) * 11, r = tipo === "cauda" ? 7.5 * (1 - u) + 1.6 : 6.4; osso(x, y, x - 2, y - r * 2.1, r * 0.35, 1); t.el(x, y, r, r * 0.9, (px, py) => escolhe(OSSO, 2.8 - (px - x + py - y) / r, px, py, 3)); t.el(x, y + 1, r * 0.32, r * 0.32, OSSO[1]); } }
  });
  if (enterrado) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > cy - 14 + (ruido(x / 9, 1, 6) - 0.5) * 12) o.d[(y * W + x) * 4 + 3] = 0; // só as pontas de fora
  o.contorno(rgb("#5a4426"));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (!o.d[k + 3]) continue; if (y > cy + 1 && ruido(x / 5, y / 3, 7) < (y - cy) * 0.09) continue; for (let i = 0; i < 4; i++) base.d[k + i] = o.d[k + i]; } // areia encostada no pé
  if (enterrado) for (let x = cx - 60; x < cx + 60; x++) { const y = cy - 13 + (ruido(x / 9, 1, 6) - 0.5) * 12; for (let k = 0; k < 9; k++) t.set(x, y + k, escolhe(A, 3 - k * 0.12, x, y + k, 6)); }
  return Object.assign(t.pronto(), { cx: cx / 3, cy: cy / 3 });
}

const RECEITAS = {
  ...Object.fromEntries(Object.keys(CASAS).map((n) => [n, () => casa(CASAS[n])])), casaAreia: () => adobe(),
  ...Object.fromEntries(Object.keys(CURAS).map((n) => ["cura-" + n, () => casa(CURAS[n])])), "cura-areia": () => adobe({ cura: true }), "cura-espiritual": curaEspiritual,
  poco: () => poco("pedra"), pocoNeve: () => poco("neve"), pocoAreia: () => poco("areia"), bau, pararaios, placa, muralVazio: () => mural(false), muralCheio: () => mural(true), altar, castelo, estatua,
  pilar0: () => pilar(1, false), pilar1: () => pilar(2, true), pilar3: () => pilar(3, false),
  ...Object.fromEntries([0, 1, 2, 3].flatMap((i) => [["cristal" + i, () => cristais(i)], ["menir" + i, () => menir(i)]])),
  ...Object.fromEntries(["costelas", "cranio", "presa", "asa", "cauda", "espinha"].flatMap((n) => [["fossil-" + n, () => fossil(n)], ["fossilE-" + n, () => fossil(n, true)]])),
};
export const NOMES_FINOS = Object.keys(RECEITAS);
export function pintarFino(nome) {
  if (nome.startsWith("gente-")) return pintarGente(nome.slice(6));
  return RECEITAS[nome]();
}

// Guarda os prontos. pegar() devolve o desenho ou null enquanto não chega (quem pediu usa o antigo nesse meio-tempo).
export class Finos {
  constructor(pintar = pintarFino) { this.pintar = pintar; this.prontos = new Map(); this.fila = new Set(); this.pintor = null; }
  pegar(nome) {
    const f = this.prontos.get(nome);
    if (f) return f;
    if (this.pintor?.vivo) { this.fila.add(nome); return null; }
    return this.receber(nome, this.pintar(nome)); // aparelho sem o pintor: faz na hora
  }
  receber(nome, { w, h: alt, cores, ...pontos }) {
    const img = document.createElement("canvas");
    img.width = w; img.height = alt;
    img.getContext("2d").putImageData(new ImageData(cores, w, alt), 0, 0);
    const f = { img, width: w / 3, height: alt / 3, ...pontos };
    this.prontos.set(nome, f); this.fila.delete(nome);
    return f;
  }
}
