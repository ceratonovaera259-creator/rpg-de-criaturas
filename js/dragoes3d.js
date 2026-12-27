// Beta 4.0 · Parte 14: DRAGÕES COM DNA NOVO, nas duas visões.
//  - Dragões espirituais (níveis 0 a 3, do azul-claro ao azul-escuro): agora são serpentes compridas
//    que nadam no ar, sem asas, com crina de chama acesa nas costas, chifres em galho, bigodes longos
//    que brilham, quatro patinhas com garras e a ponta da cauda em chama. O corpo ondula ao voar.
//  - Dragões novos no mesmo jeito serpente (Parte 15): 6 gelo, 7 jade, 8 trovão, 9 infernal.
//  - Dragões do deserto (níveis 4 e 5): serpes com asas de couro (os braços SÃO as asas), babado de
//    chifres atrás da cabeça, couraça de escamas, duas patas fortes e cauda terminando em clava de espinhos.
// Feitos de cubinhos como os animais (bichos3d.js) e montados aos poucos, sem travar o jogo.

import { montar, E, C, par, rgb, esc, mix, hash, TAU, desenhoDeLado } from "./bichos3d.js";
import { encomendar } from "./oficina.js";

const luz = (c) => [...c, 1];
const CORES = [["#4a8ac8", "#8ac8f0", "#d0f0ff"], ["#3a6ab0", "#6a9ae0", "#b0d8ff"], ["#2a4a9a", "#4a72c8", "#8ab0f0"], ["#1a2a6a", "#2a4aa0", "#5a7ad8"],
  ["#9a6a2a", "#d8a450", "#f6dc98"], ["#8a3a1a", "#c8682a", "#f0a860"],
  // novos (já no jeito serpente): 6 gelo, 7 jade, 8 trovão, 9 infernal
  ["#7a96b8", "#c8dcf0", "#f4fbff"], ["#1a5a3a", "#2e9a5a", "#a8e0a0"], ["#2a1a4a", "#4a3a7a", "#c8b8e8"], ["#140406", "#3a0a0a", "#b0402a"]];
// crina e chama: [claro, médio]; osso: chifres e garras; olho
const SERPES = [
  { chama: ["#e8ffff", "#9ae8ff"], osso: "#e8f4ff" }, { chama: ["#d8f4ff", "#7ac8ff"], osso: "#e8f4ff" },
  { chama: ["#b0d8ff", "#4a8aff"], osso: "#e8f4ff" }, { chama: ["#8ab0ff", "#2a4ad8"], osso: "#e8f4ff" }, null, null,
  { chama: ["#ffffff", "#a8e8ff"], osso: "#bfe8ff", olho: "#3ac8ff", gelo: true },     // Dragão de Gelo (Picos Gelados)
  { chama: ["#fff0a0", "#e8c040"], osso: "#f0e0a0", olho: "#ffd83a", folhas: true },  // Dragão de Jade (Selva das Cachoeiras)
  { chama: ["#ffffa0", "#ffe020"], osso: "#e8e0ff", olho: "#ffff60", raio: true },    // Dragão do Trovão (Planalto das Tempestades)
  { chama: ["#ffd65a", "#ff4a0e"], osso: "#2a1a1a", olho: "#ffcf3a", lava: true },    // Dragão Infernal (Terras Demoníacas)
];

// ---------- dragão serpente (espiritual e os novos) ----------
function espiritual(nivel, q) {
  const tipo = SERPES[nivel], [ce, cm, cc] = CORES[nivel].map(rgb), [ch0, ch1] = tipo.chama.map(rgb);
  const L = 5.6, N = 24, fase = (q / 4) * TAU, K = 1.55; // K: a cabeça é bem maior, pra ser vista de longe
  // a espinha: x vai da cabeça (+) até a cauda (−); ondula de lado e pra cima e pra baixo
  const esp = (u) => [L / 2 - u * L, Math.sin(u * TAU * 1.1 - fase) * 0.36 * u, Math.sin(u * TAU * 0.9 - fase + 1) * 0.42 * (0.3 + u)];
  const raio = (u) => Math.max(0.06, 1.25 * (u < 0.08 ? 0.2 + u * 0.6 : u < 0.35 ? 0.25 : 0.25 * Math.pow(1 - (u - 0.35) / 0.65, 0.9) + 0.025)); // a cauda nunca fica mais fina que um cubinho
  const pts = [], rs = [];
  for (let i = 0; i <= N; i++) { const u = 0.04 + (i / N) * 0.96; pts.push(esp(u)); rs.push(raio(u)); }
  const meioZ = (x) => { const u = Math.min(1, Math.max(0, (L / 2 - x) / L)); return esp(u)[2]; };
  // escamas: costas escuras com losangos, barriga clara em placas (faixas)
  const escama = (x, y, z) => {
    const zc = meioZ(x);
    if (z < zc - 0.12) return Math.abs(((x * 9) % 1 + 1) % 1 - 0.5) < 0.08 ? esc(cc, 0.82) : mix(cc, [255, 240, 200], 0.15);
    if (tipo.lava && hash(Math.floor(x * 12), Math.floor(y * 12), Math.floor(z * 12)) < 0.1) return luz(ch1); // rachaduras de lava
    if (tipo.gelo && hash(Math.floor(x * 10), Math.floor(y * 10), Math.floor(z * 10)) < 0.08) return luz([255, 255, 255]); // cristais
    const lx = Math.floor(x * 14 + Math.floor(y * 14) * 0.5);
    const g = 0.88 + 0.2 * hash(lx, Math.floor(y * 14), Math.floor(z * 14));
    return esc(z > zc + 0.14 ? mix(cm, ce, 0.65) : cm, g * (((x * 14 + y * 7) % 1 + 1) % 1 < 0.15 ? 0.78 : 1));
  };
  const pecas = [C(pts, rs, escama)];
  // crina nas costas (chama, cristais de gelo, folhas ou faíscas), tremendo conforme o quadro
  for (let i = 1; i < N - 2; i += 1) {
    const u = 0.04 + (i / N) * 0.96, p = esp(u), r = raio(u), alt = (0.2 + 0.14 * hash(i, q, 3)) * (1 - u * 0.6);
    const ch = (x, y, z) => luz(z > p[2] + r + alt * 0.5 ? ch0 : ch1);
    const corCrina = tipo.folhas ? (i % 2 ? rgb("#3ac85a") : rgb("#8ae04a")) : tipo.gelo ? luz(i % 2 ? ch0 : ch1) : ch;
    const torto = tipo.raio ? (i % 2 ? 0.08 : -0.08) : Math.sin(i + q) * 0.04;
    pecas.push(C([[p[0], p[1], p[2] + r * 0.7], [p[0] - 0.12, p[1] + torto, p[2] + r + alt]], [0.06, tipo.gelo ? 0.02 : 0.01], corCrina, 2));
  }
  // ponta da cauda: tufo
  const pc = esp(1);
  for (let k = 0; k < 5; k++) pecas.push(C([pc, [pc[0] - 0.3 - 0.1 * hash(k, q, 1), pc[1] + (k - 2) * 0.08, pc[2] + (k - 2) * 0.07 + 0.05]], [0.07, 0.01], luz(k % 2 ? ch0 : ch1), 2));
  // cabeça (peças em coordenadas da cabeça, aumentadas K vezes)
  const h = esp(0.02), hx = h[0] + 0.1, hz = h[2] + 0.05, hy = h[1];
  const Pt = (x, y, z) => [hx + x * K, hy + y * K, hz + z * K];
  const Eh = (c, r, cor, pri) => E(Pt(...c), r.map((v) => v * K), cor, pri);
  const Ch = (ps, r, cor, pri) => C(ps.map((p) => Pt(...p)), r.map((v) => v * K), cor, pri);
  const dois = (f) => [f(1), f(-1)];
  const pele = (x, y, z) => esc(z < hz - 0.06 * K ? cc : cm, 0.88 + 0.2 * hash(Math.floor(x * 30), Math.floor(y * 30), Math.floor(z * 30)));
  pecas.push(Eh([0, 0, 0], [0.26, 0.19, 0.17], pele), Eh([0.3, 0, -0.02], [0.24, 0.12, 0.09], pele));
  pecas.push(Eh([0.24, 0, -0.12], [0.22, 0.1, 0.045], esc(cc, 0.95)));                                 // mandíbula
  pecas.push(Eh([0.38, 0, -0.09], [0.1, 0.07, 0.014], rgb("#1a0a14"), 2));                              // boca
  pecas.push(...dois((s) => Ch([[0.43, s * 0.05, -0.08], [0.44, s * 0.05, -0.13]], [0.014, 0.005], rgb("#ffffff"), 3))); // presas
  pecas.push(...dois((s) => Eh([0.5, s * 0.05, 0.04], [0.025, 0.02, 0.02], rgb("#0a1020"), 3)));      // narinas
  const olho = tipo.olho ? rgb(tipo.olho) : ch1;
  pecas.push(...dois((s) => Eh([0.1, s * 0.15, 0.08], [0.055, 0.035, 0.035], luz([255, 255, 255]), 3))); // olho
  pecas.push(...dois((s) => Eh([0.12, s * 0.17, 0.08], [0.025, 0.018, 0.025], luz(olho), 4)));
  pecas.push(...dois((s) => Eh([0.08, s * 0.15, 0.13], [0.09, 0.045, 0.022], esc(ce, 0.8), 2)));      // sobrancelha
  // chifres em galho
  const osso = rgb(tipo.osso);
  pecas.push(...[1, -1].flatMap((s) => {
    const b = [[-0.05, s * 0.1, 0.12], [-0.25, s * 0.16, 0.32], [-0.45, s * 0.2, 0.42], [-0.62, s * 0.22, 0.44]];
    return [Ch(b, [0.045, 0.035, 0.025, 0.012], osso, 1), Ch([b[1], [-0.18, s * 0.24, 0.5]], [0.025, 0.01], osso, 1), Ch([b[2], [-0.4, s * 0.28, 0.6]], [0.02, 0.008], osso, 1)];
  }));
  // bigodes longos que brilham, ondulando pra trás
  pecas.push(...dois((s) => {
    const w = [[0.48, s * 0.08, 0.01]];
    for (let k = 1; k <= 5; k++) w.push([0.48 - k * 0.24, s * (0.1 + k * 0.08), -0.06 - k * 0.05 + Math.sin(fase + k) * 0.06]);
    return Ch(w, [0.02, 0.018, 0.015, 0.012, 0.01, 0.007], luz(mix(ch0, cc, 0.3)), 2);
  }));
  // juba atrás da cabeça
  for (let k = 0; k < 7; k++) pecas.push(Ch([[-0.15, (k - 3) * 0.05, 0.05], [-0.5 - 0.1 * hash(k, 2, q), (k - 3) * 0.1, 0.1 - Math.abs(k - 3) * 0.04]], [0.07, 0.015], tipo.folhas ? rgb(k % 2 ? "#3ac85a" : "#2a8a3a") : luz(ch1), 1));
  // quatro patinhas com três garras, encolhidas debaixo do corpo
  for (const u of [0.18, 0.5]) for (const s of [1, -1]) {
    const p = esp(u), r = raio(u), mexe = Math.sin(fase + u * 6 + (s > 0 ? 0 : Math.PI)) * 0.08;
    const pe = [p[0] + 0.12 + mexe, p[1] + s * (r + 0.1), p[2] - r - 0.2];
    pecas.push(C([[p[0], p[1] + s * r * 0.6, p[2] - r * 0.3], [p[0] - 0.04, p[1] + s * (r + 0.08), p[2] - r - 0.05], pe], [0.08, 0.06, 0.05], escama));
    for (let k = -1; k <= 1; k++) pecas.push(C([pe, [pe[0] + 0.1, pe[1] + k * 0.045, pe[2] - 0.05]], [0.022, 0.007], osso, 2));
  }
  return montar(pecas, 1 / 13, -Infinity);
}

// ---------- dragão do deserto (serpe de asas de couro) ----------
function deserto(nivel, q) {
  const [ce, cm, cc] = CORES[nivel].map(rgb), ang = [0.75, 0.25, -0.3, 0.2][q]; // batida da asa
  const couraca = (x, y, z) => {
    if (z < 0.02) return mix(cc, [255, 240, 210], 0.2); // barriga em placas
    const g = 0.88 + 0.22 * hash(Math.floor(x * 18 + Math.floor(z * 18) * 0.5), Math.floor(y * 18), Math.floor(z * 18));
    return esc(z > 0.18 ? ce : cm, g);
  };
  const pecas = [];
  // corpo, peito, pescoço curvo e cabeça
  pecas.push(E([0, 0, 0], [0.75, 0.32, 0.3], couraca), E([0.45, 0, 0.05], [0.4, 0.3, 0.3], couraca));
  const pes = [[0.7, 0, 0.12], [0.95, 0, 0.32], [1.2, 0, 0.42]];
  pecas.push(C(pes, [0.2, 0.15, 0.12], couraca));
  const hx = 1.38, hz = 0.44;
  pecas.push(E([hx, 0, hz], [0.22, 0.15, 0.13], couraca), E([hx + 0.25, 0, hz - 0.04], [0.2, 0.1, 0.08], couraca));
  pecas.push(E([hx + 0.2, 0, hz - 0.11], [0.2, 0.08, 0.035], esc(cc, 0.9)), E([hx + 0.33, 0, hz - 0.08], [0.09, 0.06, 0.012], rgb("#2a0a06"), 2));
  pecas.push(par(E([hx + 0.08, 0.12, hz + 0.05], [0.04, 0.03, 0.025], luz(rgb("#ff4a1a")), 3)));
  // babado de chifres atrás da cabeça e um chifre no focinho
  const chifre = (x, y, z) => mix(rgb("#3a2a1a"), rgb("#e8d8b0"), Math.min(1, Math.max(0, (z - hz) / 0.45)));
  for (let k = 0; k < 5; k++) {
    const an = -0.9 + k * 0.45;
    pecas.push(par(C([[hx - 0.1, 0.08, hz + 0.05], [hx - 0.35 - Math.cos(an) * 0.1, 0.12 + Math.cos(an) * 0.15, hz + 0.12 + Math.sin(an) * 0.3]], [0.035, 0.008], chifre, 1)));
  }
  pecas.push(C([[hx + 0.36, 0, hz + 0.03], [hx + 0.42, 0, hz + 0.14]], [0.03, 0.006], chifre, 1));
  // espinhos nas costas
  for (let k = 0; k < 8; k++) { const x = 0.9 - k * 0.32; pecas.push(C([[x, 0, k < 3 ? 0.25 : 0.2], [x - 0.08, 0, (k < 3 ? 0.25 : 0.2) + 0.16 - k * 0.01]], [0.04, 0.006], chifre, 1)); }
  // cauda grossa terminando em clava de espinhos
  const cx = [[-0.6, 0, 0.0], [-1.2, 0.05, -0.05], [-1.8, 0.12 * Math.sin(q), 0.02], [-2.3, 0.18 * Math.sin(q), 0.12]];
  pecas.push(C(cx, [0.24, 0.15, 0.09, 0.07], couraca), E(cx[3], [0.14, 0.12, 0.12], couraca));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; pecas.push(C([cx[3], [cx[3][0] - 0.05, cx[3][1] + Math.cos(a) * 0.22, cx[3][2] + Math.sin(a) * 0.22]], [0.04, 0.006], chifre, 1)); }
  // duas patas fortes recolhidas no voo
  pecas.push(...par(C([[-0.2, 0.22, -0.1], [-0.1, 0.28, -0.38], [-0.35, 0.28, -0.5]], [0.13, 0.08, 0.05], couraca)));
  pecas.push(...par(C([[-0.35, 0.28, -0.5], [-0.48, 0.28, -0.55]], [0.03, 0.008], rgb("#2a1a0a"), 2)));
  // asas de couro: o braço com três dedos longos e a membrana esticada entre eles
  const mem = mix(cm, ce, 0.45);
  for (const s of [1, -1]) {
    const zz = (y) => 0.2 + Math.sin(ang) * (y - 0.3) * 0.9;  // a asa sobe ou desce do ombro pra ponta
    const ombro = [0.45, s * 0.28, 0.2], pulso = [0.25, s * 1.3, zz(1.3)];
    pecas.push(C([ombro, [0.55, s * 0.75, zz(0.75)], pulso], [0.08, 0.06, 0.05], couraca, 1));
    const dedos = [[0.1, 2.8], [-0.6, 2.4], [-1.0, 1.6]];
    for (const [dx, dy] of dedos) pecas.push(C([pulso, [dx, s * dy, zz(dy)]], [0.035, 0.012], esc(ce, 0.8), 1));
    pecas.push(C([pulso, [0.42, s * 1.45, zz(1.45) + 0.1]], [0.03, 0.005], chifre, 2)); // unha do polegar
    // membrana: fatias finas ao longo da envergadura, a borda de trás com recortes entre os dedos
    for (let y = 0.3; y <= 2.75; y += 0.08) {
      const fr = (y - 0.3) / 2.45;
      const frente = 0.5 - fr * 0.4, tras = -0.6 - fr * 0.5 + Math.abs(Math.sin(fr * Math.PI * 2.5)) * 0.35;
      const comp = (frente - tras) / 2;
      if (comp < 0.05) continue;
      pecas.push(E([(frente + tras) / 2, s * y, zz(y)], [comp, 0.06, 0.045 + Math.abs(Math.sin(ang)) * 0.05], (x, yy, z) => esc(mem, 0.85 + 0.25 * hash(Math.floor(x * 10), Math.floor(yy * 6), 7) * (Math.abs(((x * 6) % 1 + 1) % 1 - 0.5) < 0.06 ? 0.6 : 1))));
    }
  }
  return montar(pecas, 1 / 13, -Infinity);
}

export const montarDragao = (nivel, q) => (nivel === 4 || nivel === 5 ? deserto(nivel, q) : espiritual(nivel, q));

// ---------- a classe ----------
export class Dragoes3D {
  constructor() {
    this.modelos = new Map(); this.topos = new Map(); this.fila = []; this.rodando = false;
    // montados só quando um dragão vai aparecer (ele entra de fora da tela, dá tempo); cada um leva uns 80 ms
  }
  modelo(nivel, q) {
    const chave = nivel * 10 + q, m = this.modelos.get(chave);
    if (m !== undefined) return m;
    for (let qq = 0; qq < 4; qq++) { // pede os 4 quadros de uma vez
      const k = nivel * 10 + qq;
      if (this.modelos.has(k)) continue;
      this.modelos.set(k, undefined);
      encomendar("dragao", [nivel, qq], (r) => this.modelos.set(k, r), () => { this.fila.push([k, () => montarDragao(nivel, qq)]); this.rodar(); });
    }
    return null;
  }
  rodar() {
    if (this.rodando) return;
    this.rodando = true;
    const passo = () => {
      const ate = performance.now() + 8;
      while (this.fila.length && performance.now() < ate) {
        const [k, f] = this.fila.shift();
        let m = null;
        try { m = f(); } catch (e) { console.warn("dragão", k, e); }
        this.modelos.set(k, m);
      }
      if (this.fila.length) agendar(); else this.rodando = false;
    };
    const agendar = () => (window.requestIdleCallback ? requestIdleCallback(passo, { timeout: 250 }) : setTimeout(passo, 30));
    agendar();
  }
  // visão de cima: o dragão de lado, uns 55 a 80 pixels de comprimento (o antigo tinha 44)
  topo(nivel, q) {
    const chave = nivel * 10 + q;
    if (this.topos.has(chave)) return this.topos.get(chave);
    const m = this.modelo(nivel, q);
    if (!m) return null;
    const r = desenhoDeLado(m, "dragao", null, nivel === 4 || nivel === 5 ? 0.78 : 0.6);
    this.topos.set(chave, r);
    return r;
  }
}
