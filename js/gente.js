// Moradores das vilas no traço fino (Peça 3 da Beta 3.0). As cores de cada um são as mesmas de antes (moradores.js);
// aqui fica o molde do corpo e o que cada um veste e carrega. Medidas: x = 0 é o meio, y = 0 é o chão, para cima é negativo.
import { Tinta, h, pal, rgb, tom, escolhe } from "./tinta.js";

const LINHA = rgb("#1f1a24"), MAD = pal("#3a2210", "#6a4420", "#96683a", "#bc8c54"), ACO = pal("#3a3e48", "#6c727e", "#a0a6b2", "#dce0e8");
// cab: cabelo; chapeu, oculos, barba, roupa e item: o que cada um tem
const GENTE = {
  biologo: { pele: "#f1c9a5", cabelo: "#6a4a2c", blusa: "#5a8a3a", gola: "#f0eee0", calca: "#b89a6a", bota: "#4a3424", cab: "curto", oculos: "#2a2a30", roupa: "colete", colete: "#b8a070", mochila: "#7a4e2c", item: "caderno" },
  biologa: { pele: "#e8b896", cabelo: "#c0503a", blusa: "#c0503a", gola: "#f4f0e6", calca: "#3a3a4a", bota: "#6a4a2c", cab: "comprido", capuz: "#f4f0e6", peludo: true, roupa: "casaco", item: "caderno" },
  arqueologo: { pele: "#d8a47a", cabelo: "#a8a8a8", blusa: "#c8b080", gola: "#e8dcc0", calca: "#7a6a4a", bota: "#4a3424", cab: "curto", chapeu: "aba", corChapeu: "#a07a44", fita: "#5a3a1a", bigode: true, roupa: "colete", colete: "#8a6a3a", item: "pincel" },
  curandeira: { pele: "#c68a5e", cabelo: "#3a2418", blusa: "#f2ece0", gola: "#c84a4a", calca: "#e4ddcc", bota: "#8a6a44", cab: "comprido", pano: "#f7f2e8", vestido: true, roupa: "avental", avental: "#ffffff", cruz: true, item: "pocao" },
  morador: { pele: "#f1c9a5", cabelo: "#5a3a22", blusa: "#7a5a3a", gola: "#e8e0d0", calca: "#3a3a4a", bota: "#2a2a30", cab: "curto", chapeu: "gorro", corChapeu: "#3a6ab0", cachecol: "#c83a3a", roupa: "casaco", barbaCurta: true },
  fazendeira: { pele: "#f1c9a5", cabelo: "#b8562c", blusa: "#f0eee0", gola: "#ffffff", calca: "#4a7ab8", bota: "#6a4a2c", cab: "tranca", chapeu: "palha", corChapeu: "#e4c060", fita: "#c8443a", roupa: "jardineira", item: "forcado" },
  menino: { pele: "#c68a5e", cabelo: "#4a2e18", blusa: "#ffd23a", gola: "#e88a1a", calca: "#3a5a3a", bota: "#e8e8f0", cab: "curto", chapeu: "bone", corChapeu: "#d8402c", roupa: "faixa", bermuda: true, escala: 0.76, cabeca: 1.16 },
  ferreiro: { pele: "#d8a47a", cabelo: "#4a2a1a", blusa: "#8a3a2a", gola: "#6a2a1e", calca: "#3a3036", bota: "#1e1a1c", cab: "careca", barba: "#4a2a1a", roupa: "avental", avental: "#6a4628", forte: 1.2, mangaCurta: true, item: "martelo" },
  vulcanologa: { pele: "#a8704a", cabelo: "#2a1a18", blusa: "#c8ccd4", gola: "#e8601e", calca: "#9a9ea8", bota: "#3a2a26", cab: "comprido", capuz: "#d4d8e0", roupa: "casaco", faixaCor: "#e8601e", item: "medidor" },
  pescador: { pele: "#a8704a", cabelo: "#2a1a10", blusa: "#e8e4d4", gola: "#e8e4d4", calca: "#2a6a9a", bota: "#a8704a", cab: "curto", chapeu: "folha", corChapeu: "#5fa044", roupa: "aberta", mangaCurta: true, bermuda: true, item: "vara" },
  botanica: { pele: "#8a5a3c", cabelo: "#2a2230", blusa: "#3f8f34", gola: "#d8e8a0", calca: "#c8b080", bota: "#5a3a1a", cab: "coque", flor: "#ff5a8a", oculos: "#e8d070", roupa: "avental", avental: "#d8c898", item: "vaso" },
  inventora: { pele: "#f1c9a5", cabelo: "#8a5ac8", blusa: "#e8b82a", gola: "#3a3a4a", calca: "#4a4a5e", bota: "#1e1e28", cab: "chanel", goggles: "#7af0ff", roupa: "casaco", item: "chave" },
  vigia: { pele: "#d8a47a", cabelo: "#c8c8d0", blusa: "#2a4a78", gola: "#ffe85a", calca: "#2a2a38", bota: "#1a1a22", cab: "curto", capuz: "#2a4a78", barbaCurta: true, roupa: "casaco", faixaCor: "#ffe85a", item: "lanterna" },
  minerador: { pele: "#e8b896", cabelo: "#5a3a22", blusa: "#7a6a5a", gola: "#4a4038", calca: "#4a5a7a", bota: "#2a2420", cab: "curto", chapeu: "capacete", corChapeu: "#e8a82a", barba: "#5a3a22", roupa: "suspensorio", item: "picareta" },
  geologa: { pele: "#c68a5e", cabelo: "#c8c4d8", blusa: "#e8e4f4", gola: "#ffffff", calca: "#6a6258", bota: "#4a3a2a", cab: "chanel", roupa: "colete", colete: "#7a5aa8", item: "cristal" },
};
export const TIPOS_DE_GENTE = Object.keys(GENTE);

export function pintarGente(nome) { // "ferreiro" ou "ferreiro*" (de olhos fechados)
  const pisca = nome.endsWith("*"), v = GENTE[nome.replace("*", "")] || GENTE.morador, W = 72, H = 96;
  const final = new Tinta(W, H), forte = v.forte || 1;
  // cada peça tem o próprio contorno, na cor escurecida dela
  const peca = (cor, fn) => { const t = new Tinta(W, H); t.ox = 36; t.oy = H - 3; t.e = v.escala || 1; fn(t); t.contorno(tom(typeof cor === "string" ? rgb(cor) : cor, 0.34)); for (let k = 0; k < t.d.length; k += 4) if (t.d[k + 3]) for (let i = 0; i < 4; i++) final.d[k + i] = t.d[k + i]; };
  const vol = (cor, cx, r, dobra = 0) => { const c = rgb(cor), p = [tom(c, 0.62), tom(c, 0.8), c, tom(c, 1.13), tom(c, 1.26)]; return (x, y) => escolhe(p, 2.5 - ((x - cx) / r) * 1.1 + (dobra && Math.sin(x * 0.9 + y * 0.25) > 0.75 ? -dobra : 0), Math.round(x * 3), Math.round(y * 3), 2); };
  const cabY = -61, K = v.cabeca || 1; // centro da cabeça

  if (v.mochila) peca(v.mochila, (t) => { t.ret(-15, -50, 30, 23, vol(v.mochila, 0, 15)); t.ret(-13, -53, 26, 6, tom(rgb("#c8b48a"), 1)); });
  if (v.cab === "comprido" && !v.capuz) peca(v.cabelo, (t) => t.poli([[-13, cabY - 6], [13, cabY - 6], [16, -43], [11, -38], [-11, -38], [-16, -43]], vol(v.cabelo, 0, 15, 1)));
  if (v.capuz) peca(v.capuz, (t) => { t.el(0, cabY - 1, 16.5, 17.5, vol(v.capuz, 0, 16)); t.poli([[-15, -54], [15, -54], [17, -44], [-17, -44]], vol(v.capuz, 0, 16)); });

  // pernas
  if (v.vestido) peca(v.calca, (t) => { for (const s of [-1, 1]) t.el(s * 5, -2, 5, 3, vol(v.bota, s * 5, 5)); t.poli([[-9, -30], [9, -30], [15, -5], [8, -3.4], [0, -4.6], [-8, -3.4], [-15, -5]], vol(v.calca, 0, 13, 1)); });
  else for (const s of [-1, 1]) {
    peca(v.bota, (t) => { t.poli([[s * 5.6 - 4.4, -9], [s * 5.6 + 4.4, -9], [s * 5.6 + (s > 0 ? 6 : 4.6), 0], [s * 5.6 - (s < 0 ? 6 : 4.6), 0]], vol(v.bota, s * 5.6, 5)); t.ret(s * 5.6 - 5, -1, 10.4, 1.4, tom(rgb(v.bota), 0.45)); });
    if (v.bermuda) peca(v.pele, (t) => t.ret(s * 5.6 - 3.2, -16, 6.4, 9, vol(v.pele, s * 5.6, 4)));
    peca(v.calca, (t) => { const b = v.bermuda ? -14 : -7; t.poli([[s < 0 ? -10 * forte : -0.5, -30], [s < 0 ? 0.5 : 10 * forte, -30], [s * 5.6 + 4.6, b], [s * 5.6 - 4.6, b]], vol(v.calca, s * 5.6, 6, 0.8)); if (!v.bermuda) t.ret(s * 5.6 - 3, -18, 6, 1, tom(rgb(v.calca), 0.78)); });
  }
  // braços (o da direita da tela segura o item)
  const ombro = 12.4 * forte, braco = (s, mx, my) => {
    const cx = s * (ombro + 3.4), cy = -36;
    if (v.mangaCurta || nome.startsWith("menino")) { peca(v.pele, (t) => { t.poli([[s * ombro - 3, -44], [s * ombro + 3, -44], [cx + 3, cy], [cx - 3, cy]], vol(v.pele, cx, 5)); t.poli([[cx - 3.4, cy - 2], [cx + 3.4, cy - 2], [mx + 2.6, my], [mx - 2.6, my]], vol(v.pele, mx, 5)); }); peca(v.blusa, (t) => t.poli([[s * (ombro - 4), -50], [s * (ombro + 2), -49], [s * (ombro + 5.6), -40], [s * (ombro - 1), -39]], vol(v.blusa, s * ombro, 6))); }
    else peca(v.blusa, (t) => { t.poli([[s * (ombro - 5), -50], [s * (ombro + 2), -49], [cx + s * 3.6, cy], [cx - s * 3.4, cy + 1]], vol(v.blusa, s * ombro, 6)); t.poli([[cx - 3.6, cy - 3], [cx + 3.6, cy - 3], [mx + 3.4, my], [mx - 3.4, my]], vol(v.blusa, mx, 5)); t.ret(mx - 3.6, my - 2, 7.2, 2, rgb(v.gola)); });
    peca(v.pele, (t) => t.el(mx, my + 2.4, 3.3, 3.3, vol(v.pele, mx, 3)));
  };
  const alto = ["forcado", "vara", "picareta"].includes(v.item), mao = v.item ? [ombro + 5, alto ? -31 : -30] : [ombro + 4.4, -26];
  if (alto) item(v.item, mao[0], mao[1], peca);
  braco(-1, -(ombro + 4.4), -26); braco(1, mao[0], mao[1]);

  // tronco
  peca(v.blusa, (t) => {
    const q = 9.4 * forte, o = ombro + 1.4, comp = v.roupa === "casaco" ? -21 : -28;
    t.poli([[-4, -53], [4, -53], [o, -50], [o - 1.4, -40], [q, comp], [-q, comp], [-o + 1.4, -40], [-o, -50]], vol(v.blusa, 0, o, 0.5));
    if (v.roupa === "aberta") t.poli([[-4, -53], [4, -53], [2.4, -28], [-2.4, -28]], vol(v.pele, 0, 5));
    if (v.roupa === "casaco") { t.ret(-0.5, -50, 1.2, 30, tom(rgb(v.blusa), 0.55)); for (const y of [-44, -37, -30]) t.ret(2, y, 2, 2, rgb(v.gola)); for (const s of [-1, 1]) t.ret(s * 5.5 - 2.5, -31, 5, 1, tom(rgb(v.blusa), 0.55)); if (v.faixaCor) { t.ret(-o + 2, -42, o * 2 - 4, 2, rgb(v.faixaCor)); } t.ret(-q, comp - 2.4, q * 2, 2.4, v.peludo ? rgb("#f4f0e6") : tom(rgb(v.blusa), 0.72)); }
    if (v.roupa === "colete") for (const s of [-1, 1]) { t.poli([[s * 3, -53], [s * (o - 1), -50], [s * (o - 2.4), -40], [s * q, -28], [s * 2, -28], [s * 3.6, -42]], vol(v.colete, 0, o)); t.ret(s * 6 - 2, -39, 4.4, 4, tom(rgb(v.colete), 0.78)); t.ret(s * 6 - 2, -39, 4.4, 1, tom(rgb(v.colete), 1.2)); }
    if (v.roupa === "jardineira") { t.poli([[-6.4, -44], [6.4, -44], [q, -34], [q, -28], [-q, -28], [-q, -34]], vol(v.calca, 0, 10)); for (const s of [-1, 1]) { t.linha(s * 5, -44, s * 7.6, -51, rgb(v.calca), 3); t.ret(s * 5 - 1, -44, 2, 2, rgb("#ffd45c")); } t.ret(-3, -40, 6, 5, tom(rgb(v.calca), 0.78)); }
    if (v.roupa === "faixa") { t.ret(-o, -44, o * 2, 4, (x, y) => (t.tem(t.ox + x * t.e + 0.01, t.oy + y * t.e + 0.01) ? rgb(v.gola) : null)); }
    if (v.roupa === "suspensorio") for (const s of [-1, 1]) t.linha(s * 5, -28, s * 7, -51, rgb("#b0481f"), 2);
    if (v.roupa === "avental") { t.poli([[-6, -46], [6, -46], [8.6, -37], [9.4, -14], [-9.4, -14], [-8.6, -37]], vol(v.avental, 0, 10, 0.5)); for (const s of [-1, 1]) t.linha(s * 5, -46, s * 4, -52, tom(rgb(v.avental), 0.75), 1); t.ret(-9, -31, 18, 1.4, tom(rgb(v.avental), 0.72)); }
    else if (v.roupa !== "casaco") { t.ret(-q, -30, q * 2, 2.6, rgb("#4a2e1a")); t.ret(-2, -30.4, 4, 3.2, rgb("#ffd45c")); }
    if (v.cruz) { t.ret(-1.4, -44, 3, 8, rgb("#d8343c")); t.ret(-4, -41.4, 8, 3, rgb("#d8343c")); }
    for (const s of [-1, 1]) t.poli([[0, -48.6], [s * 5.6, -53], [s * 2, -54]], rgb(v.gola)); // gola
  });
  if (v.cachecol) peca(v.cachecol, (t) => { t.poli([[-9, -53], [9, -53], [10, -46], [-10, -46]], vol(v.cachecol, 0, 9, 1)); t.poli([[3, -47], [8, -47], [9, -34], [4, -34]], vol(v.cachecol, 6, 3, 1)); });

  // cabeça
  peca(v.pele, (t) => { for (const s of [-1, 1]) t.el(s * 12 * K, cabY + 2, 2.6, 3.6, vol(v.pele, s * 12, 3)); });
  peca(v.pele, (t) => {
    const f = vol(v.pele, 0, 15); t.el(0, cabY - 1, 12 * K, 12.6 * K, f); t.poli([[-11.4 * K, cabY], [11.4 * K, cabY], [8, cabY + 9.4], [3, cabY + 12.4], [-3, cabY + 12.4], [-8, cabY + 9.4]], f);
    t.ret(-6, cabY + 11, 12, 1, tom(rgb(v.pele), 0.8));
    for (const s of [-1, 1]) {
      const x = s * 5.2;
      if (pisca) t.ret(x - 2.4, cabY + 2, 5, 1, LINHA);
      else { t.ret(x - 2.4, cabY - 1, 5, 5.4, rgb("#ffffff")); t.ret(x - 1.4, cabY - 1, 3, 5.4, rgb("#3a2a24")); t.ret(x - 1.4, cabY - 0.4, 1, 1.6, rgb("#ffffff")); t.ret(x - 2.8, cabY - 2, 5.8, 1.2, LINHA); }
      t.ret(x - 2.6, cabY - 5, 5.4, 1.4, tom(rgb(v.barba || v.cabelo), 0.75));
      t.el(s * 8, cabY + 6, 2.2, 1.5, tom(rgb(v.pele), 0.98).map((c, i) => c + [14, -22, -18][i])); // bochecha
    }
    t.ret(-0.6, cabY + 3.4, 2, 2, tom(rgb(v.pele), 0.74));
    t.ret(-2.6, cabY + 8, 5.4, 1, rgb("#93403c")); t.ret(2.2, cabY + 7.2, 1, 1, rgb("#93403c"));
    if (v.barbaCurta) t.poli([[-10.6, cabY + 4], [-7, cabY + 6.4], [0, cabY + 6.2], [7, cabY + 6.4], [10.6, cabY + 4], [7.6, cabY + 10.4], [0, cabY + 13], [-7.6, cabY + 10.4]], (x, y) => (Math.abs(x) < 2.8 && y > cabY + 7.6 && y < cabY + 9 ? rgb("#93403c") : tom(rgb(v.cabelo), 0.9 + h(Math.round(x * 2), Math.round(y * 2), 4) * 0.25)));
  });
  if (v.barba) peca(v.barba, (t) => t.poli([[-11.6, cabY + 1], [-9.6, cabY + 5], [-3, cabY + 5.4], [0, cabY + 6.4], [3, cabY + 5.4], [9.6, cabY + 5], [11.6, cabY + 1], [11, cabY + 12], [5, cabY + 19], [0, cabY + 21], [-5, cabY + 19], [-11, cabY + 12]], (x, y) => (Math.abs(x) < 2.6 && y > cabY + 8 && y < cabY + 9.4 ? rgb("#93403c") : vol(v.barba, 0, 12, 1.2)(x, y))));
  if (v.bigode) peca(v.cabelo, (t) => { for (const s of [-1, 1]) t.poli([[0, cabY + 5.4], [s * 6, cabY + 6.4], [s * 8, cabY + 9], [s * 3, cabY + 8.4], [0, cabY + 7.6]], vol(v.cabelo, 0, 8)); });
  if (v.oculos) for (const s of [-1, 1]) { const f = new Tinta(W, H); f.ox = 36; f.oy = H - 3; for (let a = 0; a < 40; a++) { const g = (a / 40) * 6.283; f.set(36 + s * 5.4 + Math.cos(g) * 4.6, H - 3 + cabY + 1.4 + Math.sin(g) * 4.4, rgb(v.oculos)); } f.linha(-1, cabY + 0.4, 1, cabY + 0.4, rgb(v.oculos)); f.linha(s * 10, cabY + 0.4, s * 12, cabY, rgb(v.oculos)); for (let k = 0; k < f.d.length; k += 4) if (f.d[k + 3]) for (let i = 0; i < 4; i++) final.d[k + i] = f.d[k + i]; }

  // cabelo
  const Q = (l) => l.map(([x, y]) => [x * K, cabY + y * K]), fc = vol(v.cabelo, 0, 13, 0.9);
  if (v.cab !== "careca") peca(v.cabelo, (t) => {
    const franja = v.cab === "chanel" ? [[12, 6], [10, -3], [7, -5], [3, -4], [-1, -6.4], [-5, -3.6], [-9, -5], [-10.4, 6]] : v.cab === "curto" ? [[12, 0], [10, -4], [8, -7], [4, -5.4], [0, -8], [-4, -5.6], [-8, -7.4], [-10, -3], [-12, 0]] : [[12, 4], [10.4, -3], [6, -7], [0, -9], [-3, -6], [-8, -4], [-10.6, 0], [-12, 4]];
    t.poli(Q([[-13, 2], [-13.4, -7], [-9, -14], [0, -16.4], [9, -14], [13.4, -7], [13, 2], ...franja]), fc);
    if (v.cab === "chanel") for (const s of [-1, 1]) t.poli(Q([[s * 13.4, -6], [s * 15, 4], [s * 12.4, 11], [s * 9, 9], [s * 10.4, 0]]), fc);
    if (v.cab === "comprido") for (const s of [-1, 1]) t.poli(Q([[s * 13, -4], [s * 14.6, 8], [s * 13, 19], [s * 9.6, 14], [s * 10.6, 2]]), fc);
  });
  if (v.cab === "tranca") for (const s of [-1, 1]) peca(v.cabelo, (t) => { for (let k = 0; k < 6; k++) t.el(s * (13 - k * 0.3), cabY + 7 + k * 4.4, 3.6 - k * 0.24, 3, vol(v.cabelo, s * 13, 3.4)); t.ret(s * 11.6 - 2, cabY + 30, 5, 2, rgb("#e0443c")); t.el(s * 11.6, cabY + 34, 2, 3, rgb(v.cabelo)); });
  if (v.cab === "coque") peca(v.cabelo, (t) => t.el(0, cabY - 18, 7, 5.6, fc));
  if (v.flor) peca(v.flor, (t) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566; t.el(-10 + Math.cos(a) * 2.8, cabY - 10 + Math.sin(a) * 2.8, 2, 2, rgb(v.flor)); } t.el(-10, cabY - 10, 1.5, 1.5, rgb("#ffe068")); });
  if (v.capuz) peca(v.capuz, (t) => { // a abertura do capuz em volta do rosto
    const f = vol(v.capuz, 0, 17); for (let i = 0; i <= 30; i++) { const a = Math.PI * 0.86 + (i / 30) * Math.PI * 1.28, r = v.peludo ? 3.6 + h(i, 1, 3) * 1.2 : 3; t.el(Math.cos(a) * 14, cabY - 0.6 + Math.sin(a) * 14.4, r, r, v.peludo ? (x, y) => tom(rgb(v.capuz), 0.84 + h(Math.round(x * 2), Math.round(y * 2), 2) * 0.2) : f); }
    if (!v.peludo && v.faixaCor) for (let i = 4; i <= 26; i++) { const a = Math.PI * 0.86 + (i / 30) * Math.PI * 1.28; t.ret(Math.cos(a) * 15.4, cabY - 0.6 + Math.sin(a) * 15.8, 1, 1, rgb(v.faixaCor)); }
  });
  if (v.goggles) peca("#2a2a30", (t) => { t.poli([[-13.4, cabY - 9], [13.4, cabY - 9], [13, cabY - 5.4], [-13, cabY - 5.4]], rgb("#4a3a2c")); for (const s of [-1, 1]) { t.el(s * 5.4, cabY - 8, 5, 4.6, rgb("#8a8e98")); t.el(s * 5.4, cabY - 8, 3.6, 3.2, (x, y) => tom(rgb(v.goggles), y < cabY - 8 ? 1.1 : 0.7)); t.ret(s * 5.4 - 2, cabY - 10, 2, 1, rgb("#ffffff")); } });
  if (v.pano) peca(v.pano, (t) => { t.poli(Q([[-14, -3], [-13.4, -10], [-8, -15.6], [0, -17.4], [8, -15.6], [13.4, -10], [14, -3], [7, -8.6], [0, -10], [-7, -8.6]]), vol(v.pano, 0, 13, 0.7)); t.poli(Q([[-13, -4], [-7, -8.8], [0, -10.4], [7, -8.8], [13, -4], [13, -6.4], [7, -11], [0, -12.6], [-7, -11], [-13, -6.4]]), rgb(v.gola)); });
  if (v.chapeu) chapeu(v, cabY, K, peca, vol);
  if (v.item && !alto) item(v.item, mao[0], mao[1], peca);
  return final.pronto();
}

function chapeu(v, y, K, peca, vol) {
  const c = v.corChapeu, f = vol(c, 0, 13);
  if (v.chapeu === "gorro") peca(c, (t) => { t.poli([[-13.6, y - 5], [-12.6, y - 13], [-6, y - 19], [6, y - 19], [12.6, y - 13], [13.6, y - 5]], (x, yy) => tom(f(x, yy), Math.round(x) % 3 === 0 ? 0.84 : 1)); t.ret(-14, y - 8, 28, 5, (x) => tom(rgb("#e8ecf6"), Math.round(x) % 3 === 0 ? 0.82 : 1)); t.el(0, y - 21, 4.2, 4, (x, yy) => tom(rgb("#f4f6fc"), 0.84 + h(Math.round(x * 2), Math.round(yy * 2), 2) * 0.18)); });
  else if (v.chapeu === "bone") { peca(c, (t) => { t.poli([[-14, y - 5], [-14, y - 12], [-8, y - 18.6], [0, y - 20], [8, y - 18.6], [14, y - 12], [14, y - 5]], f); t.linha(0, y - 20, 0, y - 7, tom(rgb(c), 0.7)); t.el(0, y - 12, 3.4, 3.4, rgb("#fff4e0")); }); peca(c, (t) => t.poli([[-12, y - 7], [12, y - 7], [17, y - 3], [10, y - 2.4], [-10, y - 2.4], [-15, y - 3]], (x, yy) => tom(rgb(c), yy < y - 5 ? 1.1 : 0.76))); }
  else if (v.chapeu === "capacete") { peca(c, (t) => { t.poli([[-14, y - 5], [-13, y - 13], [-7, y - 19], [0, y - 20.6], [7, y - 19], [13, y - 13], [14, y - 5]], f); t.ret(-2, y - 20, 4, 13, tom(rgb(c), 1.18)); }); peca(c, (t) => t.poli([[-15, y - 7], [15, y - 7], [16.6, y - 3.6], [-16.6, y - 3.6]], (x, yy) => tom(rgb(c), yy < y - 5.6 ? 1.15 : 0.74))); peca("#6a5a30", (t) => { t.el(0, y - 11.4, 4.6, 4.4, rgb("#8a8e98")); t.el(0, y - 11.4, 3.2, 3, rgb("#fff8d0")); t.ret(-1, y - 13, 2, 1, rgb("#ffffff")); }); }
  else { // de aba: feltro, palha ou folha de palmeira
    const trama = v.chapeu === "aba" ? f : (x, yy) => tom(f(x, yy), (Math.round(x * 1.2) + Math.round(yy * 1.2)) % 3 === 0 ? 0.8 : 1.04), larg = v.chapeu === "aba" ? 19 : 22;
    peca(c, (t) => { t.el(0, y - 6, larg, 5, (x, yy) => tom(trama(x, yy), yy > y - 4 ? 0.68 : 1)); if (v.chapeu === "folha") for (let i = 0; i < 9; i++) t.poli([[-20 + i * 4.4, y - 4], [-16 + i * 4.4, y - 4], [-19 + i * 4.8, y + 1]], tom(rgb(c), i % 2 ? 0.7 : 0.86)); });
    peca(c, (t) => { t.poli(v.chapeu === "folha" ? [[-14, y - 7], [0, y - 23], [14, y - 7]] : [[-12, y - 8], [-10.4, y - 17], [-4, y - 20.4], [0, y - 19], [4, y - 20.4], [10.4, y - 17], [12, y - 8]], trama); if (v.fita) t.ret(-12, y - 10.4, 24, 3, rgb(v.fita)); });
  }
}

function item(nome, x, y, peca) {
  const cabo = (x0, y0, x1, y1) => peca(MAD[1], (t) => { t.linha(x0, y0, x1, y1, MAD[2], 3); t.linha(x0 - 0.8, y0, x1 - 0.8, y1, MAD[3], 1); });
  if (nome === "forcado") { cabo(x, -1, x, y - 34); peca(ACO[0], (t) => { t.ret(x - 6, y - 36, 12, 2, ACO[2]); for (const k of [-6, -1, 4]) t.ret(x + k, y - 47, 2, 12, ACO[3]); }); }
  else if (nome === "vara") { cabo(x - 1, -8, x + 9, y - 54); peca("#d8d8e0", (t) => { t.linha(x + 9, y - 54, x + 14, y - 26, rgb("#e8e8f0")); t.el(x + 14, y - 25, 2, 2.6, rgb("#e0443c")); }); peca(ACO[0], (t) => t.el(x + 2, y - 8, 3, 3, ACO[2])); }
  else if (nome === "picareta") { cabo(x, -4, x, y - 28); peca(ACO[0], (t) => { t.poli([[x - 15, y - 21], [x - 8, y - 28], [x, y - 31], [x + 8, y - 28], [x + 14, y - 20], [x + 7, y - 25], [x, y - 26.6], [x - 7, y - 25]], (px) => ACO[px < x ? 3 : 1]); t.ret(x - 2.4, y - 32, 5, 6, ACO[2]); }); }
  else if (nome === "martelo") { cabo(x, y + 6, x, y - 13); peca(ACO[0], (t) => { t.ret(x - 7, y - 20, 14, 8, (px, py) => ACO[py < y - 18 ? 3 : px > x + 3 ? 0 : 2]); }); }
  else if (nome === "caderno") { peca("#7a3a22", (t) => { t.ret(x - 6, y - 8, 11, 13, rgb("#9a4a2c")); t.ret(x - 4, y - 8, 9, 12, rgb("#f7eed8")); for (let k = 0; k < 4; k++) t.ret(x - 2.6, y - 5.6 + k * 2.4, 6 - (k % 2) * 2, 1, rgb("#9a8a78")); }); }
  else if (nome === "pincel") { cabo(x, y + 6, x, y - 7); peca("#8a6a40", (t) => { t.ret(x - 2, y - 9, 4, 3, ACO[2]); t.poli([[x - 2.6, y - 9], [x + 2.6, y - 9], [x + 3, y - 15], [x - 3, y - 15]], rgb("#ecd8a8")); }); }
  else if (nome === "pocao") peca("#3a5a4a", (t) => { t.el(x, y - 2, 5, 5, (px, py) => (py < y - 3 ? rgb("#dff6ee") : tom(rgb("#ff5a78"), px < x ? 1.15 : 0.82))); t.ret(x - 1.6, y - 10, 3.4, 4, rgb("#dff6ee")); t.ret(x - 2, y - 12, 4, 2.4, MAD[2]); t.ret(x - 3, y - 4, 1.4, 2, rgb("#ffffff")); });
  else if (nome === "medidor") peca(ACO[0], (t) => { t.ret(x - 4, y - 9, 9, 13, ACO[1]); t.ret(x - 2.6, y - 7.6, 6, 5, rgb("#ffb43a")); t.linha(x, y - 3.6, x + 2, y - 6.6, rgb("#8a2410")); t.ret(x - 1, y - 16, 1.4, 7, ACO[3]); t.ret(x - 2, y, 2, 2, rgb("#e0443c")); t.ret(x + 2, y, 2, 2, rgb("#5ad070")); });
  else if (nome === "vaso") peca("#6a3a1e", (t) => { t.poli([[x - 5, y - 6], [x + 5, y - 6], [x + 3.4, y + 3], [x - 3.4, y + 3]], (px) => tom(rgb("#c8703c"), px < x ? 1.1 : 0.78)); t.ret(x - 6, y - 8, 12, 2.6, rgb("#dc8a52")); for (const [dx, dy, c] of [[-4, -14, "#4aa03e"], [0, -18, "#6cc054"], [4, -13, "#3a8a32"]]) { t.linha(x, y - 8, x + dx, y + dy, rgb("#3a7a2c")); t.el(x + dx, y + dy, 2.8, 3.4, rgb(c)); } t.el(x, y - 19, 1.8, 1.8, rgb("#ffd84a")); });
  else if (nome === "chave") peca(ACO[0], (t) => { t.linha(x, y + 6, x, y - 12, ACO[2], 3); t.el(x, y - 15, 5, 5, (px, py) => (Math.abs(px - x) < 1.8 && py < y - 14 ? null : ACO[px < x ? 3 : 2])); });
  else if (nome === "lanterna") peca(ACO[0], (t) => { t.ret(x - 3, y + 4, 6, 1.4, ACO[1]); t.ret(x - 4, y + 5, 8, 10, (px) => rgb(Math.abs(px - x) < 2 ? "#fff6c8" : "#ffc84a")); t.ret(x - 4.6, y + 15, 9.4, 2, ACO[1]); t.linha(x, y, x, y + 4, ACO[1]); });
  else if (nome === "cristal") peca("#1c5a7a", (t) => { t.poli([[x - 4, y + 1], [x - 5, y - 7], [x - 1, y - 14], [x + 4, y - 6], [x + 3, y + 1]], (px) => rgb(px < x - 1.4 ? "#c8faff" : px < x + 1.6 ? "#5ad4f0" : "#2a90b8")); });
}
