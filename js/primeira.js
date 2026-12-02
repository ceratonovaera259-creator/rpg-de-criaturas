// Beta 4.0 · Parte 1: visão em PRIMEIRA PESSOA ("3D feito de 2D", técnica de raycasting).
// - O chão é a MESMA pintura da visão de cima (os pedaços do mapa.js), vista deitada em perspectiva.
// - Árvores, montanhas, casas, placas, ruínas, criaturas e moradores são os mesmos desenhos 2D,
//   de pé e sempre virados para o jogador (billboards), do mais longe para o mais perto.
// - O Yanjiro anda livre (não de quadradinho em quadradinho); cada vez que ele entra num tile novo,
//   o passo vai para o servidor como antes (batalhas, missões e save continuam iguais).
// Tecla V alterna com a visão de cima.

import { spriteCriatura } from "./sprites.js";
import { spriteMorador } from "./moradores.js";
import { AMBIENTES } from "./ambiente.js";
import { luz } from "./dia.js";

// resolução interna (ampliada na tela de 960x720). Começa em 480x360 e baixa sozinha
// se o aparelho não der conta (Parte 5: celulares mais fracos)
let W = 480, H = 360;
const PLANO = 0.72;              // campo de visão (~72°)
let F = W / 2 / PLANO;           // pixels por unidade de mundo a 1 tile de distância
const RESOLUCOES = [[480, 360], [400, 300], [320, 240]];
const OLHO = 1.05;               // altura dos olhos do Yanjiro (em tiles)
const LONGE = 17;                // até onde se enxerga
const NEBLINA0 = 5;              // a neblina começa aqui
const VEL = 3.4, VEL_GIRO = 2.3; // tiles/s e radianos/s
const RAIO = 0.24;               // "corpo" do Yanjiro para as colisões
const P = 16, ESC = 3, CS = 256;

// tiles que só pintam o chão (o resto tem um desenho em pé)
const SO_CHAO = new Set("GFDNVL~.=EQJ,MdOwIPKkv".split(""));
// o que tampa a vista (para fotos e para a mira)
const TAPA_VISTA = new Set("TB^hjCARUocYXW".split(""));
// cores de cada tile (minimapa e chão ainda não pintado)
const COR_TILE = {
  G: "#4f9a3e", F: "#2c5a2e", T: "#2e6a2a", D: "#e0c27a", N: "#e8eef4", V: "#5a4a44", L: "#e8601e", "~": "#3a7ad0",
  "^": "#8a8a8a", ".": "#b8925a", "=": "#9a7444", H: "#c84a4a", B: "#1e4a22", S: "#8a6a3a", R: "#9aa0a0", h: "#8a5a3a",
  j: "#8a5a3a", W: "#7a7a80", E: "#3a8a90", A: "#2a8a7a", Q: "#4a2a2a", J: "#6a3a2a", ",": "#c0501a", M: "#e8601e",
  C: "#3a2a30", X: "#c0a040", U: "#5a1a1a", Z: "#7a1010", d: "#e8cc88", O: "#2e7a30", w: "#1e4a90", Y: "#d0ecff",
  I: "#5a6a5a", i: "#6a6a7a", P: "#8a8070", c: "#a080e0", o: "#3a3030", v: "#9a6a3a", K: "#8a3a1a", k: "#f08020",
};
// céu (alto → horizonte) de cada lugar; a neblina usa a cor do horizonte
const CEUS = {
  campo: ["#5d9ee6", "#cfe6f2"], floresta: ["#0e1814", "#2c3c32"], deserto: ["#6aa6e0", "#f2deb2"],
  gelo: ["#8aa8c8", "#e6eef6"], vulcao: ["#2a0e0a", "#8a3a24"], agua: ["#5d9ee6", "#cfe6f2"],
  espiritual: ["#101e44", "#4a7ab0"], demoniaco: ["#1a0306", "#5a0e10"], selva: ["#4e98c0", "#bfe0c8"],
  tempestade: ["#141a28", "#3c4456"], pedra: ["#6a6a8e", "#bab2c6"], fogo: ["#3a1406", "#b8582a"],
};

const rgbN = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const CEUS_N = Object.fromEntries(Object.entries(CEUS).map(([k, [a, b]]) => [k, [rgbN(a), rgbN(b)]]));
const COR_N = Object.fromEntries(Object.entries(COR_TILE).map(([k, v]) => [k, rgbN(v)]));
const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const pack = (r, g, b) => (LITTLE ? (255 << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 255) >>> 0;

export class PrimeiraPessoa {
  constructor(canvas, mapa, moradores, criaturas, aoPasso) {
    this.tela = canvas; this.ctx = canvas.getContext("2d");
    this.mapa = mapa; this.moradores = moradores; this.criaturas = criaturas; this.aoPasso = aoPasso;
    this.ativa = false;
    this.x = 0; this.y = 0; this.ang = 0;
    this.baixo = document.createElement("canvas"); // tela interna em baixa resolução
    this.g = this.baixo.getContext("2d");
    this.resolucao(0);
    this.toque = null;   // analógico do celular: { x, y } de -1 a 1
    this.olhando = null; // dedo arrastando na tela para virar a cabeça
    this.chao = new Map();      // pixels de cada pedaço do chão já pintado (Uint32Array)
    this.objetos = new Map();   // desenho em pé de cada tile, recortado
    this.criat = new Map();     // criaturas em tamanho maior
    this.teclas = new Set();
    this.balanco = 0;
    this.montarMinimapa();

    addEventListener("keydown", (e) => { if (this.ativa) this.teclas.add(e.code); });
    addEventListener("keyup", (e) => this.teclas.delete(e.code));
    addEventListener("blur", () => this.teclas.clear());
    addEventListener("mousemove", (e) => {
      if (this.ativa && document.pointerLockElement === this.tela) this.ang += e.movementX * 0.0026;
    });
    canvas.addEventListener("click", () => {
      if (this.ativa && this.podeMover && document.pointerLockElement !== this.tela) this.tela.requestPointerLock?.();
    });
  }

  resolucao(i) {
    this.nivelRes = i;
    [W, H] = RESOLUCOES[i];
    F = W / 2 / PLANO;
    this.baixo.width = W; this.baixo.height = H;
    this.img = this.g.createImageData(W, H);
    this.px32 = new Uint32Array(this.img.data.buffer);
  }
  // se os quadros estão demorando, desenha com menos pixels (só piora, nunca fica trocando)
  medir(ms) {
    this.media = this.media == null ? ms : this.media * 0.95 + ms * 0.05;
    this.desdeTroca = (this.desdeTroca || 0) + 1;
    if (this.desdeTroca > 90 && this.media > 24 && this.nivelRes < RESOLUCOES.length - 1) {
      this.resolucao(this.nivelRes + 1);
      this.desdeTroca = 0; this.media = null;
    }
  }

  // Parte 5: celular. Arrastar o dedo na tela vira a cabeça; o analógico anda.
  ligarToque(tela) {
    if (this.toqueLigado) return;
    this.toqueLigado = true;
    this.modoToque = true;
    if (this.nivelRes === 0) this.resolucao(1); // celular começa um pouco mais leve
    tela.style.touchAction = "none";
    tela.addEventListener("pointerdown", (e) => {
      if (!this.ativa || e.pointerType === "mouse" || this.olhando) return;
      this.olhando = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), andou: 0 };
      try { tela.setPointerCapture(e.pointerId); } catch {}
    });
    tela.addEventListener("pointermove", (e) => {
      const o = this.olhando;
      if (!o || o.id !== e.pointerId) return;
      const dx = e.clientX - o.x;
      o.x = e.clientX; o.andou += Math.abs(dx);
      if (this.podeMover) this.ang += dx * 0.0075;
    });
    const soltar = (e) => {
      const o = this.olhando;
      if (!o || o.id !== e.pointerId) return;
      this.olhando = null;
      // toque rápido sem arrastar = o mesmo que o botão E (falar / batalhar com quem está na mira)
      if (e.type === "pointerup" && o.andou < 12 && performance.now() - o.t < 300 && this.naMira()) this.aoTocar?.();
    };
    for (const ev of ["pointerup", "pointercancel"]) tela.addEventListener(ev, soltar);
  }

  get mouseTravado() { return document.pointerLockElement === this.tela; }
  soltarMouse() { if (this.mouseTravado) document.exitPointerLock(); }

  ligar() {
    const m = this.mapa;
    this.x = m.pos.x + 0.5; this.y = m.pos.y + 0.5;
    this.ang = { direita: 0, baixo: Math.PI / 2, esquerda: Math.PI, cima: -Math.PI / 2 }[m.dir] ?? 0;
    this.tile = { x: m.pos.x, y: m.pos.y };
    this.ativa = true;
    this.teclas.clear();
  }
  desligar() {
    this.ativa = false;
    this.soltarMouse();
    const a = ((this.ang % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    this.mapa.dir = ["direita", "baixo", "esquerda", "cima"][Math.round(a / (Math.PI / 2)) % 4];
  }

  // ---------- movimento ----------
  bloqueado(tx, ty) {
    const t = this.mapa.m.terrenos[this.mapa.tile(tx, ty)];
    if (!t || t.bloqueia) return true;
    for (const n of Object.values(this.moradores.npcs)) if (n.x === tx && n.y === ty) return true; // ninguém atravessa os moradores
    return false;
  }
  cabe(x, y) {
    for (let ty = Math.floor(y - RAIO); ty <= Math.floor(y + RAIO); ty++) {
      for (let tx = Math.floor(x - RAIO); tx <= Math.floor(x + RAIO); tx++) if (this.bloqueado(tx, ty)) return false;
    }
    return true;
  }

  mover(dt) {
    const k = this.teclas, m = this.mapa;
    // se o jogo mudou a posição (curou no centro, servidor corrigiu, visita...), vai para lá
    if (m.pos.x !== this.tile.x || m.pos.y !== this.tile.y) {
      this.x = m.pos.x + 0.5; this.y = m.pos.y + 0.5; this.tile = { x: m.pos.x, y: m.pos.y };
    }
    if (!this.podeMover) { this.teclas.clear(); return; }
    if (k.has("ArrowLeft")) this.ang -= VEL_GIRO * dt;
    if (k.has("ArrowRight")) this.ang += VEL_GIRO * dt;
    let fr = 0, lado = 0;
    if (k.has("KeyW") || k.has("ArrowUp")) fr++;
    if (k.has("KeyS") || k.has("ArrowDown")) fr--;
    if (k.has("KeyD")) lado++;
    if (k.has("KeyA")) lado--;
    let forca = 1;
    if (this.toque && !fr && !lado) { // analógico: pra cima anda pra frente, pros lados vai de lado
      fr = -this.toque.y; lado = this.toque.x;
      forca = Math.min(1, Math.hypot(fr, lado) * 1.25); // empurrar pouco = andar devagar
    }
    if (!fr && !lado) { this.balanco *= 0.85; return; }
    const c = Math.cos(this.ang), s = Math.sin(this.ang), n = Math.hypot(fr, lado);
    const vx = ((c * fr - s * lado) / n) * VEL * forca * dt, vy = ((s * fr + c * lado) / n) * VEL * forca * dt;
    if (this.cabe(this.x + vx, this.y)) this.x += vx;
    if (this.cabe(this.x, this.y + vy)) this.y += vy;
    this.balanco += dt * 9;
    // entrou num tile novo → passo para o servidor (diagonal vira dois passos retos)
    const tx = Math.floor(this.x), ty = Math.floor(this.y);
    let dx = tx - this.tile.x, dy = ty - this.tile.y;
    if (!dx && !dy) return;
    if (dx && dy) {
      if (!this.bloqueado(this.tile.x + dx, this.tile.y)) { this.passo(dx, 0); dx = 0; }
      else if (!this.bloqueado(this.tile.x, this.tile.y + dy)) { this.passo(0, dy); dy = 0; }
    }
    this.passo(dx, dy);
  }
  passo(dx, dy) {
    if (!dx && !dy) return;
    this.tile = { x: this.tile.x + dx, y: this.tile.y + dy };
    this.aoPasso(dx, dy);
  }

  // ---------- chão ----------
  pixelChao(X, Y) { // cor (Uint32) do chão no pixel de arte X,Y
    const m = this.mapa;
    if (X < 0 || Y < 0 || X >= m.L || Y >= m.A) return 0;
    const ci = ((Y / CS) | 0) * m.ncx + ((X / CS) | 0);
    let d = this.chao.get(ci);
    if (!d) {
      const pc = m.pedacos[ci];
      if (pc) {
        d = new Uint32Array(pc.getContext("2d").getImageData(0, 0, pc.width, pc.height).data.buffer);
        d.w = pc.width;
        this.chao.set(ci, d);
      } else {
        this.faltando ??= ci; // pinta depois, com calma
        return 0;
      }
    }
    return d[(Y % CS) * d.w + (X % CS)];
  }
  pintarFaltando() {
    if (this.faltando == null || this.pintando) return;
    const ci = this.faltando;
    this.faltando = null; this.pintando = true;
    const fazer = () => { this.mapa.pedaco(ci); this.pintando = false; };
    if (window.requestIdleCallback) requestIdleCallback(fazer, { timeout: 300 }); else setTimeout(fazer, 20);
  }

  // ---------- desenhos em pé ----------
  // Usa o próprio desenharObjeto do mapa, num canvas à parte, e recorta o que foi pintado.
  objeto(tx, ty) {
    const chave = ty * 100000 + tx;
    if (this.objetos.has(chave)) return this.objetos.get(chave);
    if (this.orcamento-- <= 0) return undefined; // muitos desenhos novos num quadro só: o resto fica pro próximo
    const c = this.mapa.tile(tx, ty);
    const grande = c === "C" || c === "A";
    const larg = grande ? 288 : 72, alt = grande ? 288 : 96;
    const ox = tx * P + P / 2 - larg / 2, oy = ty * P + P - alt + (grande ? 32 : 8); // canto de cima-esquerda, em pixels de arte
    const cap = this.capturar(larg, alt, ox, oy, () => this.mapa.desenharObjeto(c, tx, ty));
    const r = cap && { ...cap, wx: (ox + cap.x0 + cap.w / 2) / P, ergue: ty + 1 - (oy + cap.y0 + cap.h) / P };
    this.objetos.set(chave, r);
    if (this.objetos.size > 6000) this.objetos.clear();
    return r;
  }
  capturar(larg, alt, ox, oy, desenhar) {
    const cv = (this.cap ??= document.createElement("canvas"));
    cv.width = larg; cv.height = alt;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.setTransform(1 / ESC, 0, 0, 1 / ESC, -ox, -oy);
    const m = this.mapa, antes = m.ctx;
    m.ctx = g;
    try { desenhar(); } finally { m.ctx = antes; }
    const d = g.getImageData(0, 0, larg, alt).data;
    let x0 = larg, y0 = alt, x1 = -1, y1 = -1;
    for (let y = 0; y < alt; y++) {
      for (let x = 0; x < larg; x++) {
        if (d[(y * larg + x) * 4 + 3] < 8) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, out = document.createElement("canvas");
    out.width = w; out.height = h;
    out.getContext("2d").drawImage(cv, x0, y0, w, h, 0, 0, w, h);
    return { c: out, x0, y0, w, h };
  }
  criatura(especie) {
    if (!this.criat.has(especie)) this.criat.set(especie, spriteCriatura(especie, this.criaturas[especie], 44, 0));
    return this.criat.get(especie);
  }
  balao(marca) {
    this.baloes ??= {};
    if (!this.baloes[marca]) {
      this.baloes[marca] = this.capturar(16, 16, -8, -12, () => this.moradores.balao(0, 0, marca));
    }
    return this.baloes[marca];
  }

  // ---------- desenho ----------
  coresDoLugar() {
    const p = this.mapa.ambiente?.pesos || {};
    let tot = 0;
    const alto = [0, 0, 0], horiz = [0, 0, 0];
    for (const a of AMBIENTES) {
      const k = (p[a] || 0) + (a === "campo" ? 0.15 : 0);
      if (!k || !CEUS_N[a]) continue;
      tot += k;
      for (let i = 0; i < 3; i++) { alto[i] += CEUS_N[a][0][i] * k; horiz[i] += CEUS_N[a][1][i] * k; }
    }
    for (let i = 0; i < 3; i++) { alto[i] /= tot; horiz[i] /= tot; }
    // Parte 2: noite e crepúsculo (o lugar continua dando o tom, mas bem mais escuro)
    const L = this.luz, mix = (c, alvo, k) => { for (let i = 0; i < 3; i++) c[i] += (alvo[i] - c[i]) * k; };
    const cre = L.crepusculo * (1 - L.noite * 0.4);
    mix(horiz, [242, 128, 74], cre * 0.6); mix(alto, [86, 70, 128], cre * 0.35);
    mix(alto, [4, 6, 18], L.noite * 0.9); mix(horiz, [20, 26, 52], L.noite * 0.82);
    const temp = this.mapa.ambiente?.pesos?.tempestade || 0; // céu fechado no Planalto
    mix(alto, [30, 34, 46], temp * 0.5 * (1 - L.noite));
    return { alto, horiz };
  }

  quadro(dt, t, podeMover) {
    this.podeMover = podeMover;
    this.dtUltimo = dt;
    if (!podeMover) this.soltarMouse();
    this.mover(dt);
    this.mapa.atualizarPrimeiraPessoa(dt, t, this.x, this.y);
    const t0 = performance.now();
    this.desenhar(t);
    this.medir(performance.now() - t0);
  }

  desenhar(t) {
    const m = this.mapa, px = this.px32;
    const dx = Math.cos(this.ang), dy = Math.sin(this.ang);
    const plx = -dy * PLANO, ply = dx * PLANO;
    const hor = H / 2 + Math.round(Math.sin(this.balanco) * 1.5); // o andar balança um pouquinho
    this.luz = luz();
    const L = this.luz, noite = L.noite;
    const { alto, horiz } = this.coresDoLugar();
    const neb = horiz;
    this.neb = neb;

    // céu
    for (let y = 0; y < hor; y++) {
      const k = y / hor, cor = pack(alto[0] + (horiz[0] - alto[0]) * k, alto[1] + (horiz[1] - alto[1]) * k, alto[2] + (horiz[2] - alto[2]) * k);
      px.fill(cor, y * W, (y + 1) * W);
    }
    // chão em perspectiva (cada linha da tela é uma distância)
    const nebPack = pack(neb[0], neb[1], neb[2]);
    const r0x = dx - plx, r0y = dy - ply, r1x = dx + plx, r1y = dy + ply;
    for (let y = hor; y < H; y++) {
      const dist = (OLHO * F) / (y - hor + 0.5);
      if (dist > LONGE) { px.fill(nebPack, y * W, (y + 1) * W); continue; }
      let n = (dist - NEBLINA0) / (LONGE - NEBLINA0);
      n = n < 0 ? 0 : n > 1 ? 1 : n * n * (3 - 2 * n);
      const n1 = 1 - n, nr = neb[0] * n, ng = neb[1] * n, nb = neb[2] * n;
      const sombra = Math.min(1, 0.72 + 0.28 * ((y - hor) / (H - hor)) ** 0.3); // longe fica um pouco mais escuro
      // de noite escurece (puxando para o azul), menos bem pertinho do Yanjiro
      const escuro = noite * 0.64 * Math.min(1, 0.3 + dist / 4.5);
      const lumR = 1 - escuro * 1.05, lumG = 1 - escuro, lumB = 1 - escuro * 0.8;
      let wx = (this.x + r0x * dist) * P, wy = (this.y + r0y * dist) * P;
      const sx = ((r1x - r0x) * dist * P) / W, sy = ((r1y - r0y) * dist * P) / W;
      let o = y * W;
      for (let x = 0; x < W; x++, wx += sx, wy += sy, o++) {
        const X = wx | 0, Y = wy | 0;
        let c = this.pixelChao(X, Y), r, g, b;
        if (c) {
          if (LITTLE) { r = c & 255; g = (c >> 8) & 255; b = (c >> 16) & 255; } else { r = c >>> 24; g = (c >> 16) & 255; b = (c >> 8) & 255; }
        } else {
          const k = COR_N[m.tile(X >> 4, Y >> 4)] || neb;
          r = k[0]; g = k[1]; b = k[2];
        }
        let lr = sombra * lumR, lg = sombra * lumG, lb = sombra * lumB;
        if (r > 196 && b < 96 && g < 176) { // lava e brasas: pulsam e brilham no escuro
          const k = 1 + 0.16 * Math.sin(t * 3 + X * 0.21 + Y * 0.13);
          lr = lg = lb = sombra * k;
        } else if (b > r + 40 && b > 140) { // água: ondinhas de luz e brilhos passando
          const k = 1 + 0.07 * (Math.sin(t * 2.2 + X * 0.35 + Y * 0.21) + Math.sin(t * 1.6 - X * 0.17 + Y * 0.42));
          lr *= k; lg *= k; lb *= k;
          if (((X * 7 + Y * 13 + ((t * 3) | 0) * 31) % 131) === 0) { r = g = b = 230; }
        }
        r *= lr; g *= lg; b *= lb;
        px[o] = pack((r > 255 ? 255 : r) * n1 + nr, (g > 255 ? 255 : g) * n1 + ng, (b > 255 ? 255 : b) * n1 + nb);
      }
    }
    this.g.putImageData(this.img, 0, 0);
    this.pintarFaltando();
    this.desenharCeu(t, hor, alto, horiz);

    // tudo que fica em pé, do mais longe para o mais perto
    const lista = [];
    const invDet = 1 / (plx * dy - dx * ply);
    const projetar = (wx, wy) => {
      const rx = wx - this.x, ry = wy - this.y;
      const prof = invDet * (-ply * rx + plx * ry);
      if (prof < 0.3 || prof > LONGE + 2) return null;
      const lat = invDet * (dy * rx - dx * ry);
      return { prof, sx: (W / 2) * (1 + lat / prof) };
    };
    this.orcamento = 60;
    const R = LONGE + 1, cx = Math.floor(this.x), cy = Math.floor(this.y);
    for (let ty = cy - R; ty <= cy + R; ty++) {
      for (let tx = cx - R; tx <= cx + R; tx++) {
        const ch = m.tile(tx, ty);
        if (SO_CHAO.has(ch) || !m.dentro(tx, ty) || (tx === cx && ty === cy)) continue; // onde ele pisa (porta do centro de cura) não aparece
        const p0 = projetar(tx + 0.5, ty + 0.5);
        if (!p0 || p0.sx < -W * 0.6 || p0.sx > W * 1.6) continue;
        const o = this.objeto(tx, ty);
        if (!o) continue;
        const p = projetar(o.wx, ty + 0.5);
        if (!p) continue;
        lista.push({ prof: p.prof, sx: p.sx, img: o.c, w: o.w / P, h: o.h / P, ergue: o.ergue });
      }
    }
    for (const b of m.ambiente?.bichos || []) { // criaturas selvagens
      if (!b.tipo?.selvagem || !b.especie) continue;
      const p = projetar(b.x / P, b.y / P);
      if (!p) continue;
      const pula = b.estado !== "parado" ? Math.abs(Math.sin(b.fase * 2)) * 0.12 : 0;
      lista.push({ prof: p.prof, sx: p.sx, img: this.criatura(b.especie), w: 1.4, h: 1.4, ergue: pula, espelho: b.dir < 0, a: b.a });
    }
    const npcs = Object.entries(this.moradores.npcs).filter(([id]) => id !== this.moradores.visitante?.npc).map(([id, n]) => ({ id, ...n }));
    if (this.moradores.visitante) npcs.push(this.moradores.visitante);
    for (const n of npcs) {
      const p = projetar(n.x + 0.5, n.y + 0.5);
      if (!p) continue;
      lista.push({ prof: p.prof, sx: p.sx, img: spriteMorador(n.visual, Math.sin(t * 1.7 + n.x) > 0.97), w: 14 / P, h: 20 / P, ergue: 0 });
      const marca = n.id && this.moradores.marca(n.id);
      const bl = marca && this.balao(marca);
      if (bl) lista.push({ prof: p.prof - 0.01, sx: p.sx, img: bl.c, w: bl.w / P, h: bl.h / P, ergue: 20 / P + 0.12 + Math.sin(t * 3) * 0.04 });
    }
    this.poolI = {};
    this.vivos(lista, projetar, t);
    this.atualizarParticulas(this.dtUltimo || 0.016, t);
    for (const q of this.particulas) {
      const p = projetar(q.x, q.y);
      if (!p || p.prof > 9) continue;
      lista.push({ prof: p.prof, sx: p.sx, particula: q, w: q.tam, h: q.tam, ergue: q.z, luz: q.luz });
    }
    this.vigiarRaios(projetar);
    lista.sort((a, b) => b.prof - a.prof);
    const g = this.g;
    g.imageSmoothingEnabled = false;
    for (const s of lista) {
      const esc = F / s.prof, larg = s.w * esc, alt = s.h * esc;
      const chao = hor + OLHO * esc - s.ergue * esc;
      let n = (s.prof - NEBLINA0) / (LONGE - NEBLINA0);
      n = n < 0 ? 0 : n > 1 ? 1 : n;
      g.globalAlpha = (s.a ?? 1) * (1 - n * n);
      if (g.globalAlpha <= 0.02) continue;
      const x = Math.round(s.sx - larg / 2), y = Math.round(chao - alt), lw = Math.max(1, Math.round(larg)), lh = Math.max(1, Math.round(alt));
      let img = s.img;
      const escuro = s.luz ? 0 : noite * 0.6 * Math.min(1, 0.3 + s.prof / 4.5);
      if (s.particula) { this.desenharParticula(g, s, x, y, lw, escuro); continue; }
      if (s.espelho || n > 0.05 || escuro > 0.03) { // espelhado e/ou tingido pela neblina e pela noite, num canvas à parte
        const r = (this.rasc ??= document.createElement("canvas"));
        const w0 = Math.min(lw, W * 2), h0 = Math.min(lh, H * 2);
        if (r.width < w0 || r.height < h0) { r.width = Math.max(r.width, w0); r.height = Math.max(r.height, h0); }
        const q = r.getContext("2d");
        q.clearRect(0, 0, w0, h0);
        q.imageSmoothingEnabled = false;
        q.save();
        if (s.espelho) { q.translate(w0, 0); q.scale(-1, 1); }
        q.drawImage(s.img, 0, 0, w0, h0);
        q.restore();
        if (escuro > 0.03) {
          q.globalCompositeOperation = "source-atop";
          q.fillStyle = `rgba(8,12,34,${escuro.toFixed(3)})`;
          q.fillRect(0, 0, w0, h0);
          q.globalCompositeOperation = "source-over";
        }
        if (n > 0.05) {
          q.globalCompositeOperation = "source-atop";
          q.fillStyle = `rgba(${neb[0] | 0},${neb[1] | 0},${neb[2] | 0},${(n * 0.85).toFixed(3)})`;
          q.fillRect(0, 0, w0, h0);
          q.globalCompositeOperation = "source-over";
        }
        g.drawImage(r, 0, 0, w0, h0, x, y, lw, lh);
        continue;
      }
      g.drawImage(img, x, y, lw, lh);
    }
    g.globalAlpha = 1;

    // para a tela de verdade (2x), com o filtro de cor do lugar por cima
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.baixo, 0, 0, 960, 720);
    m.ambiente?.desenharTom();
    if (this.clarao > 0.01) { // clarão do raio
      ctx.fillStyle = `rgba(230,240,255,${(this.clarao * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, 960, 720);
      this.clarao *= 0.86;
    }
    this.desenharMira(ctx);
    this.desenharPlaca(ctx);
    this.desenharMinimapa(ctx);
  }

  // ---------- Parte 2: céu (serras ao longe, nuvens, sol, lua e estrelas) ----------
  angColuna(x) { return this.ang + Math.atan(((2 * x) / W - 1) * PLANO); }
  noCeu(az, elev, hor) { // posição na tela de um ponto do céu (az: 0 = leste, PI/2 = sul; elev em radianos)
    let d = (((az - this.ang) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (Math.abs(d) > 1.2) return null;
    return { x: W / 2 + (Math.tan(d) * F), y: hor - Math.tan(Math.min(1.35, elev)) * F / Math.cos(d) };
  }
  desenharCeu(t, hor, alto, horiz) {
    const g = this.g, L = this.luz, noite = L.noite;
    const temp = this.mapa.ambiente?.pesos?.tempestade || 0;
    // estrelas (de noite, e só onde não está nublado)
    if (noite > 0.05) {
      this.estrelas ??= Array.from({ length: 260 }, (_, i) => ({
        az: (((i * 2654435761) >>> 0) % 10000) / 10000 * Math.PI * 2,
        el: 0.06 + ((((i * 40503) >>> 0) % 10000) / 10000) ** 0.8 * 1.2,
        b: 0.4 + ((i * 7919) % 100) / 160, cor: i % 9 === 0 ? "255,220,180" : i % 7 === 0 ? "190,210,255" : "255,255,255",
      }));
      for (const e of this.estrelas) {
        const p = this.noCeu(e.az, e.el, hor);
        if (!p || p.y >= hor - 2) continue;
        const pisca = 0.7 + 0.3 * Math.sin(t * (1.5 + e.b * 2) + e.az * 50);
        g.fillStyle = `rgba(${e.cor},${(noite * e.b * pisca * (1 - temp)).toFixed(3)})`;
        g.fillRect(p.x | 0, p.y | 0, e.b > 0.95 ? 2 : 1, e.b > 0.95 ? 2 : 1);
      }
    }
    // sol ou lua (fazem o caminho leste → sul → oeste)
    const a = L.astro;
    const p = this.noCeu(a.az, a.alt * 1.15 - 0.04, hor);
    if (p && p.y < hor + 6) {
      if (a.sol) {
        const brilho = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 46);
        const cor = L.crepusculo > 0.2 ? "255,170,90" : "255,246,200";
        brilho.addColorStop(0, `rgba(${cor},${(0.55 * (1 - temp)).toFixed(2)})`); brilho.addColorStop(1, `rgba(${cor},0)`);
        g.fillStyle = brilho; g.fillRect(p.x - 46, p.y - 46, 92, 92);
        g.fillStyle = L.crepusculo > 0.2 ? "#ffb070" : "#fffbe6";
        this.disco(g, p.x, p.y, 8);
      } else {
        g.fillStyle = `rgba(200,214,255,${(0.18 * noite).toFixed(2)})`; this.disco(g, p.x, p.y, 13);
        g.fillStyle = "#e8ecf4"; this.disco(g, p.x, p.y, 7);
        g.fillStyle = "#c4cad8"; g.fillRect((p.x - 3) | 0, (p.y - 2) | 0, 2, 2); g.fillRect((p.x + 2) | 0, (p.y + 2) | 0, 2, 1); g.fillRect((p.x) | 0, (p.y - 5) | 0, 1, 1);
      }
    }
    // nuvens (passam devagar; no Planalto o céu fica carregado)
    this.nuvens ??= Array.from({ length: 16 }, (_, i) => ({ az: (i / 16) * Math.PI * 2 + i * 0.37, el: 0.12 + (i % 5) * 0.07, tam: 0.7 + (i % 3) * 0.35, v: 0.004 + (i % 4) * 0.002, forma: i % 3 }));
    const qtd = Math.round(8 + temp * 8);
    const corNuvem = [
      255 - (255 - alto[0] * 0.6) * noite * 0.92, 255 - (255 - alto[1] * 0.6) * noite * 0.92, 255 - (255 - alto[2] * 0.6) * noite * 0.88,
    ].map((c) => c * (1 - temp * 0.55));
    if (L.crepusculo > 0.05) { const k = L.crepusculo * (1 - noite * 0.6) * 0.6; corNuvem[0] += (255 - corNuvem[0]) * k; corNuvem[1] += (150 - corNuvem[1]) * k; corNuvem[2] += (120 - corNuvem[2]) * k; }
    const dt = this.dtUltimo || 0.016;
    for (let i = 0; i < qtd; i++) {
      const n = this.nuvens[i];
      n.az += n.v * dt;
      const q = this.noCeu(n.az, n.el, hor);
      if (!q) continue;
      const img = this.nuvemMolde(n.forma);
      const esc = n.tam * (1.6 - n.el); // as mais baixas (longe) ficam menores e achatadas
      const w = Math.round(img.width * esc), h = Math.round(img.height * esc * 0.8);
      this.pintarMolde(g, img, q.x - w / 2, q.y - h, w, h, corNuvem, 0.85 - noite * 0.3);
    }
    // serras ao longe (duas camadas, da cor da neblina)
    for (const [cam, k, alt] of [[0, 0.88, 14], [1, 0.8, 8]]) {
      const cor = horiz.map((c) => c * k);
      g.fillStyle = `rgb(${cor[0] | 0},${cor[1] | 0},${cor[2] | 0})`;
      for (let x = 0; x < W; x += 2) {
        const az = this.angColuna(x);
        const hh = alt * (0.45 + 0.3 * Math.sin(az * 3 + cam * 2) + 0.18 * Math.sin(az * 7.3 + cam) + 0.07 * Math.sin(az * 17 + cam * 5));
        if (hh > 0.5) g.fillRect(x, Math.round(hor - hh), 2, Math.ceil(hh) + 1);
      }
    }
  }
  disco(g, cx, cy, r) {
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
  }
  nuvemMolde(forma) { // nuvem em pixel (só o formato; a cor vem na hora)
    this.moldes ??= [];
    if (this.moldes[forma]) return this.moldes[forma];
    const w = 70 + forma * 14, h = 22 + forma * 4, c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    const bolhas = [[0.2, 0.7, 0.2], [0.38, 0.5, 0.3], [0.58, 0.45, 0.34], [0.78, 0.65, 0.22], [0.5, 0.75, 0.3]];
    for (const [bx, by, br] of bolhas) {
      const r = br * h * 1.3;
      for (let y = -r; y <= r; y++) { const ww = Math.sqrt(r * r - y * y); g.fillRect(Math.round(bx * w - ww), Math.round(by * h + y), Math.round(ww * 2), 1); }
    }
    g.clearRect(0, h - 3, w, 3); // base reta
    this.moldes[forma] = c;
    return c;
  }
  pintarMolde(g, img, x, y, w, h, cor, alfa) {
    const r = (this.rascMolde ??= document.createElement("canvas"));
    r.width = img.width; r.height = img.height;
    const q = r.getContext("2d");
    q.drawImage(img, 0, 0);
    q.globalCompositeOperation = "source-in";
    q.fillStyle = `rgb(${cor[0] | 0},${cor[1] | 0},${cor[2] | 0})`;
    q.fillRect(0, 0, r.width, r.height);
    q.globalCompositeOperation = "source-over";
    g.globalAlpha = alfa;
    g.drawImage(r, Math.round(x), Math.round(y), w, h);
    g.globalAlpha = 1;
  }

  // ---------- Parte 2: clima de perto (neve, cinzas, brasas, folhas, vaga-lumes, poeira, sementes, chuva) ----------
  atualizarParticulas(dt, t) {
    const p = this.mapa.ambiente?.pesos || {}, noite = this.luz.noite;
    const alvo = {
      neve: 160 * (p.gelo || 0),
      cinza: 60 * ((p.vulcao || 0) + (p.demoniaco || 0) * 0.7),
      brasa: 14 * ((p.vulcao || 0) + (p.fogo || 0) + (p.demoniaco || 0)),
      folha: 14 * ((p.floresta || 0) + (p.selva || 0) * 0.5),
      vagalume: (6 + 26 * noite) * ((p.floresta || 0) + (p.espiritual || 0) + (p.campo || 0) * noite * 0.4),
      poeira: 26 * (p.deserto || 0) * (1 + (this.mapa.ambiente?.tormenta?.k || 0) * 6),
      semente: 10 * (p.campo || 0) * (1 - noite),
      chuva: 220 * Math.max(0, (p.tempestade || 0) - 0.1),
    };
    this.particulas ??= [];
    const conta = {};
    for (const q of this.particulas) conta[q.k] = (conta[q.k] || 0) + 1;
    for (const [k, n] of Object.entries(alvo)) for (let i = conta[k] || 0; i < Math.floor(n); i++) this.particulas.push(this.novaParticula(k, true));
    const raio = 8;
    this.particulas = this.particulas.filter((q) => {
      if ((alvo[q.k] || 0) < 1 && Math.random() < dt * 0.5) return false; // saiu do lugar: vão sumindo
      q.vida += dt;
      const s = q.s;
      switch (q.k) {
        case "neve": q.x += (0.25 + Math.sin(t * 1.3 + s * 6) * 0.3) * dt; q.z -= 0.55 * dt; break;
        case "cinza": q.x += Math.sin(t * 0.9 + s * 6) * 0.2 * dt; q.z -= 0.3 * dt; break;
        case "brasa": q.x += Math.sin(t * 2 + s * 9) * 0.3 * dt; q.z += 0.5 * dt; break;
        case "folha": q.x += (Math.sin(t * 2 + s * 6) * 0.7 + 0.2) * dt; q.y += Math.cos(t * 1.4 + s * 4) * 0.3 * dt; q.z -= 0.4 * dt; break;
        case "vagalume": q.x += Math.sin(t * 0.8 + s * 9) * 0.35 * dt; q.y += Math.cos(t * 0.7 + s * 5) * 0.35 * dt; q.z = q.z0 + Math.sin(t * 1.1 + s * 7) * 0.25; break;
        case "poeira": q.x += q.vx * dt; q.y += q.vy * dt; q.z = q.z0 + Math.sin(t * 3 + s * 6) * 0.08; break;
        case "semente": q.x += (0.4 + Math.sin(t + s * 6) * 0.2) * dt; q.z = q.z0 + Math.sin(t * 0.8 + s * 9) * 0.2; break;
        case "chuva": q.x += 0.9 * dt; q.z -= 9 * dt; break;
      }
      const longe = Math.hypot(q.x - this.x, q.y - this.y) > raio;
      if (longe || q.z < 0 || q.z > 4.5 || q.vida > q.max) Object.assign(q, this.novaParticula(q.k, false));
      return true;
    });
  }
  novaParticula(k, primeira) {
    const r = Math.sqrt(Math.random()) * 7.5, a = Math.random() * Math.PI * 2;
    const q = { k, x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r, vida: 0, s: Math.random(), max: 8 + Math.random() * 6 };
    const alto = primeira ? Math.random() * 3.5 : 3.2 + Math.random();
    switch (k) {
      case "neve": Object.assign(q, { z: alto, tam: Math.random() < 0.2 ? 0.05 : 0.03 }); break;
      case "cinza": Object.assign(q, { z: alto, tam: 0.03 }); break;
      case "brasa": Object.assign(q, { z: primeira ? Math.random() * 2 : 0.05, tam: 0.035, luz: true, max: 2 + Math.random() * 3 }); break;
      case "folha": Object.assign(q, { z: alto, tam: 0.06, cor: ["#d08a2a", "#e0a838", "#b8562a", "#8ec04a"][Math.floor(Math.random() * 4)] }); break;
      case "vagalume": Object.assign(q, { z0: 0.3 + Math.random() * 1.4, z: 1, tam: 0.035, luz: true }); break;
      case "poeira": Object.assign(q, { z0: 0.1 + Math.random() * 1.2, z: 0.5, tam: 0.03, vx: 1.6 + Math.random(), vy: 0.3, max: 3 + Math.random() * 3 }); break;
      case "semente": Object.assign(q, { z0: 0.6 + Math.random() * 1.6, z: 1, tam: 0.03 }); break;
      case "chuva": Object.assign(q, { z: primeira ? Math.random() * 4 : 3.5 + Math.random(), tam: 0.02 }); break;
    }
    return q;
  }
  desenharParticula(g, s, x, y, lw, escuro) {
    const q = s.particula, t = performance.now() / 1000, sz = Math.max(1, lw);
    const a0 = g.globalAlpha;
    switch (q.k) {
      case "neve": g.fillStyle = `rgb(${255 - escuro * 180 | 0},${255 - escuro * 170 | 0},${255 - escuro * 120 | 0})`; break;
      case "cinza": g.fillStyle = "#8a8480"; break;
      case "brasa": g.fillStyle = Math.sin(t * 9 + q.s * 20) > 0 ? "#ffb040" : "#ff6a1a"; break;
      case "folha": g.fillStyle = q.cor; break;
      case "vagalume": {
        const k = Math.max(0, Math.sin(t * 2.4 + q.s * 30));
        if (k < 0.05) return;
        g.globalAlpha = a0 * k;
        g.fillStyle = "rgba(220,255,120,.35)"; g.fillRect(x - sz, y - sz, sz * 3, sz * 3);
        g.fillStyle = "#eaff8a"; break;
      }
      case "poeira": g.fillStyle = "rgba(236,206,150,.8)"; g.fillRect(x, y, sz * 3, sz); g.globalAlpha = a0; return;
      case "semente": g.fillStyle = "rgba(255,255,250,.9)"; break;
      case "chuva": g.fillStyle = "rgba(190,210,235,.55)"; g.fillRect(x, y, Math.max(1, sz * 0.6), sz * 9); g.globalAlpha = a0; return;
    }
    g.fillRect(x, y, sz, sz);
    g.globalAlpha = a0;
  }

  // raios do Planalto das Tempestades (o sobrenatural.js decide quando caem; aqui eles aparecem de pé)
  vigiarRaios(projetar) {
    const sob = this.mapa.ambiente?.sob;
    if (!sob?.raios) return;
    this.raiosVistos ??= new WeakSet();
    const g = this.g;
    for (const r of sob.raios) {
      if (!this.raiosVistos.has(r)) { this.raiosVistos.add(r); this.clarao = 1; r.fp = Array.from({ length: 10 }, () => Math.random() - 0.5); }
      const p = projetar(r.alvo.x / P, (r.alvo.y + 20) / P);
      if (!p) continue;
      const esc = F / p.prof, chao = H / 2 + OLHO * esc, topo = -10;
      g.strokeStyle = `rgba(235,245,255,${(1 - r.t / 0.45).toFixed(2)})`;
      g.lineWidth = Math.max(1, esc * 0.04);
      g.beginPath(); g.moveTo(p.sx + r.fp[0] * 60, topo);
      for (let i = 1; i <= 9; i++) {
        const f = i / 9;
        g.lineTo(p.sx + (i < 9 ? r.fp[i] * 40 * (1 - f) : 0), topo + (chao - topo) * f);
      }
      g.stroke();
    }
  }

  // ---------- Parte 3: bichinhos, seres, fósseis e placas ----------
  // Pinta um bicho da visão de cima num canvas pequeno (o mesmo desenho, animado, a cada quadro)
  // ax, ay: ponto do desenho (em pixels de arte) que fica na posição (cw/2, ch - pe) do canvas
  vivo(cw, ch, ax, ay, pe, desenhar) {
    const chave = cw * 1000 + ch, pool = (this.pool ??= {}), i = (this.poolI[chave] = (this.poolI[chave] || 0) + 1) - 1;
    const lista = (pool[chave] ??= []);
    let c = lista[i];
    if (!c) { c = document.createElement("canvas"); c.width = cw; c.height = ch; lista.push(c); }
    const g = c.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cw, ch);
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = false;
    g.setTransform(1 / ESC, 0, 0, 1 / ESC, -(ax - cw / 2), -(ay - (ch - pe)));
    const m = this.mapa, amb = m.ambiente, antes = m.ctx;
    m.ctx = g; amb.semSombra = true;
    try { desenhar(); } catch (e) { /* um bicho com problema não derruba a tela */ } finally { m.ctx = antes; amb.semSombra = false; }
    return c;
  }
  vivos(lista, projetar, t) {
    const m = this.mapa, amb = m.ambiente;
    if (!amb) return;
    const perto = (wx, wy, max = 14) => {
      const p = projetar(wx, wy);
      return p && p.prof < max && p.sx > -W * 0.5 && p.sx < W * 1.5 ? p : null;
    };
    const por = (p, c, pe, ergue = 0) => lista.push({ prof: p.prof, sx: p.sx, img: c, w: c.width / P, h: c.height / P, ergue: ergue - pe / P });
    // bichos do campo, da floresta, do deserto... (as criaturas selvagens já têm o desenho grande)
    for (const b of amb.bichos) {
      if (b.tipo.selvagem) continue;
      if (b.tipo.pula && b.estado !== "pulando") continue; // peixe só aparece saltando
      if (b.tipo.voa) {
        const { x, y } = amb.posVoo(b), alt = Math.max(b.alt || 0, 10);
        const p = perto(x / P, y / P, 16);
        if (!p) continue;
        const c = this.vivo(40, 40, x, y - (b.alt || 0), 20, () => amb.desenharVoador(b));
        por(p, c, 20, alt / P);
        continue;
      }
      const p = perto(b.x / P, b.y / P);
      if (!p) continue;
      const c = this.vivo(56, 56, b.x, b.y, 6, () => (b.tipo.pula ? amb.desenharVoador(b) : amb.desenharBicho(b, t)));
      por(p, c, 6);
    }
    // esquilos nas pedras, cobras, pica-paus nos ninhos e esquilos espiando das tocas
    const e = m.especiais;
    if (e) {
      for (const [lista2, ativo] of [[e.pedrasEsquilo, (s) => s?.presente], [e.pedrasCobra, (s) => s && s.a > 0], [e.ninhos, (s) => s?.estado === "ninho"], [e.tocas, (s) => s?.fora]]) {
        for (const q of lista2 || []) {
          if (!ativo(q.st)) continue;
          const p = perto(q.x / P, q.ty + 0.62, 12);
          if (!p) continue;
          const c = this.vivo(40, 40, q.x, q.y, 4, () => amb.desenharFixos(q.ty, t));
          por(p, c, 4, ((q.ty + 1) * P - q.y) / P);
        }
      }
    }
    // seres: golens, raposas e lobos espirituais, demônios, fantasmas, serpente... e os chefes
    const sob = amb.sob;
    if (sob) {
      for (const s of sob.seres) {
        const p = perto(s.x / P, s.y / P);
        if (!p) continue;
        por(p, this.vivo(96, 80, s.x, s.y, 8, () => sob.desenharSer(s, t)), 8);
      }
      for (const ch of sob.chefes) {
        const p = perto(ch.x / P, ch.ty + 0.6, 16);
        if (!p) continue;
        const c = this.vivo(128, 128, ch.x, ch.y, 8, () => sob.desenharDemonio(sob.spr.demonios[ch.tipo], ch.x, ch.y, 1, ch.fase, false, false));
        por(p, c, 8, ch.varanda ? ((ch.ty + 1) * P - ch.y) / P : 0);
      }
      for (const d of sob.dragoes) {
        const p = perto(d.x / P, d.y / P, 18);
        if (!p) continue;
        const c = this.vivo(112, 96, d.x, d.y - d.alt, 48, () => sob.desenharDragao(d));
        por(p, c, 48, Math.max(1.5, d.alt / P));
      }
      for (const b of sob.saltadores) { // criaturas pulando no lago grande
        if (b.estado === "fundo") continue;
        const x = b.x + b.dir * 22 * b.p, p = perto(x / P, b.y / P, 16);
        if (!p) continue;
        por(p, this.vivo(56, 64, b.x, b.y, 6, () => sob.desenharSaltador(b, t)), 6);
      }
      for (const b of sob.aves) { // papagaios da selva
        const p = perto(b.x / P, b.y / P, 16);
        if (!p) continue;
        por(p, this.vivo(24, 24, b.x, b.y - b.alt, 12, () => sob.desenharAve(b)), 12, b.alt / P);
      }
    }
    // fósseis gigantes saindo da areia (com a bandeira, se já foram marcados)
    const mo = this.moradores;
    mo.fosseis.forEach((f, i) => {
      const cx = f.x * P + 8, cy = f.y * P + 10;
      const p = perto(cx / P, cy / P, 16);
      if (!p) return;
      const c = this.vivo(96, 64, cx, cy + 7, 2, () => {
        mo.osso(f.tipo, cx, cy, f.enterrado);
        if (mo.marcado(i)) mo.bandeira(cx + 18, cy - 4, t);
      });
      por(p, c, 2);
    });
  }

  // placa por perto: mostra para onde vai cada caminho (como na visão de cima)
  desenharPlaca(ctx) {
    const SETA = { norte: "↑", sul: "↓", leste: "→", oeste: "←" };
    let melhor = null, dm = 2.2;
    for (const p of this.mapa.placas) {
      const d = Math.hypot(this.x - (p.x + 0.5), this.y - (p.y + 0.5));
      if (d < dm) { dm = d; melhor = p; }
    }
    if (!melhor || !melhor.setas?.length) return;
    // a seta já aponta para o lado certo de onde o Yanjiro está olhando
    const ANG = { leste: 0, sul: Math.PI / 2, oeste: Math.PI, norte: -Math.PI / 2 };
    const virar = (dir) => {
      let d = ANG[dir] - this.ang;
      d = ((d % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
      return ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][((Math.round(d / (Math.PI / 4)) % 8) + 8) % 8];
    };
    ctx.globalAlpha = Math.min(1, (2.2 - dm) * 2);
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "left";
    const linhas = melhor.setas.map((s) => `${virar(s.dir)} ${s.nome}  (${SETA[s.dir]} ${s.dir})`);
    const larg = Math.max(...linhas.map((l) => ctx.measureText(l).width)) + 20, alt = linhas.length * 21 + 34;
    const X = 960 - larg - 14, Y = 196; // embaixo do minimapa, sem tampar a mira
    ctx.fillStyle = "rgba(58,34,16,.92)"; ctx.fillRect(X, Y, larg, alt);
    ctx.strokeStyle = "#c08a4c"; ctx.lineWidth = 3; ctx.strokeRect(X + 1.5, Y + 1.5, larg - 3, alt - 3);
    ctx.fillStyle = "#ffcf5c"; ctx.font = "bold 13px monospace"; ctx.fillText("Placa", X + 10, Y + 20);
    ctx.fillStyle = "#f4e2c0"; ctx.font = "bold 16px monospace";
    linhas.forEach((l, i) => ctx.fillText(l, X + 10, Y + 42 + i * 21));
    ctx.globalAlpha = 1;
  }

  // ---------- Parte 4: mira (falar, batalhar e fotografar o que está na frente) ----------
  // ângulo e distância de um ponto do mundo (em tiles) visto pelo Yanjiro
  olhar(wx, wy) {
    const rx = wx - this.x, ry = wy - this.y, dist = Math.hypot(rx, ry);
    let d = Math.atan2(ry, rx) - this.ang;
    d = ((d % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    return { dist, ang: d };
  }
  // tem árvore, casa, montanha... entre o Yanjiro e o ponto?
  livreAte(wx, wy) {
    const rx = wx - this.x, ry = wy - this.y, dist = Math.hypot(rx, ry), passos = Math.ceil(dist * 4);
    const fim = `${Math.floor(wx)},${Math.floor(wy)}`;
    for (let i = 2; i < passos; i++) {
      const tx = Math.floor(this.x + (rx * i) / passos), ty = Math.floor(this.y + (ry * i) / passos);
      if (`${tx},${ty}` === fim) break;
      if (TAPA_VISTA.has(this.mapa.tile(tx, ty))) return false;
    }
    return true;
  }
  // o que dá para fotografar agora (na frente, até ~11 tiles, sem nada tampando)
  alvosVisiveis() {
    const visivel = (x, y) => {
      const o = this.olhar(x / P, y / P);
      return o.dist < 11 && Math.abs(o.ang) < 0.58 && this.livreAte(x / P, y / P);
    };
    return this.mapa.ambiente.alvosNaTela(visivel);
  }
  fosseisVisiveis() {
    const r = [];
    this.moradores.fosseis.forEach((f, i) => {
      const o = this.olhar(f.x + 0.5, f.y + 0.6);
      if (o.dist < 7 && Math.abs(o.ang) < 0.6 && this.livreAte(f.x + 0.5, f.y + 0.6)) r.push(`fossil:${i}`);
    });
    return r;
  }
  // quem está bem na mira: morador, criatura selvagem ou bicho (o mais perto)
  naMira() {
    let melhor = null;
    const testar = (tipo, wx, wy, larg, ref, extra = {}) => {
      const o = this.olhar(wx, wy);
      if (o.dist > 9 || o.dist < 0.2) return;
      const meia = Math.atan2(larg / 2 + 0.15, o.dist); // metade da largura dele, vista daqui
      if (Math.abs(o.ang) > meia || !this.livreAte(wx, wy)) return;
      if (!melhor || o.dist < melhor.dist) melhor = { tipo, ref, dist: o.dist, ...extra };
    };
    const vis = this.moradores.visitante;
    for (const [id, n] of Object.entries(this.moradores.npcs)) if (id !== vis?.npc) testar("npc", n.x + 0.5, n.y + 0.5, 0.9, id);
    if (vis) testar("npc", vis.x + 0.5, vis.y + 0.5, 0.9, vis.npc);
    for (const b of this.mapa.ambiente?.bichos || []) {
      if (b.a < 0.3 || b.tipo.voa || (b.tipo.pula && b.estado !== "pulando")) continue;
      testar(b.tipo.selvagem ? "selvagem" : "bicho", b.x / P, b.y / P, b.tipo.selvagem ? 1.3 : 0.9, b);
    }
    return melhor;
  }
  npcNaMira(max = 2) {
    const m = this.naMira();
    if (m?.tipo !== "npc") return null;
    const n = this.moradores.npcs[m.ref] || this.moradores.visitante;
    const cheb = Math.max(Math.abs(n.x - this.mapa.pos.x), Math.abs(n.y - this.mapa.pos.y));
    return { id: m.ref, perto: cheb <= max, nome: n.nome };
  }

  desenharMira(ctx) {
    const alvo = this.podeMover ? this.naMira() : null;
    let cor = "rgba(255,255,255,.75)", texto = null;
    if (alvo?.tipo === "npc") {
      const n = this.moradores.npcs[alvo.ref] || { nome: "Visitante" };
      const perto = this.npcNaMira()?.perto;
      cor = perto ? "#ffd23a" : "rgba(255,226,122,.7)";
      texto = perto ? `E · falar com ${n.nome}` : `${n.nome} (chegue mais perto)`;
    } else if (alvo?.tipo === "selvagem") {
      cor = "#ff6a6a";
      const nome = this.criaturas[alvo.ref.especie]?.nome || "Criatura";
      texto = alvo.dist < 2.6 ? `E · batalhar com ${nome} selvagem` : `${nome} selvagem`;
    } else if (alvo?.tipo === "bicho" && this.temCamera) {
      cor = "#9ae8ff";
      const nm = this.nomeAlvo?.(alvo.ref.nome) || alvo.ref.nome;
      texto = `F · fotografar ${nm[0].toUpperCase() + nm.slice(1)}`;
    }
    ctx.fillStyle = cor;
    ctx.fillRect(478, 352, 4, 16); ctx.fillRect(472, 358, 16, 4);
    if (texto) {
      ctx.font = "bold 15px Courier New"; ctx.textAlign = "center";
      const w = ctx.measureText(texto).width + 16;
      ctx.fillStyle = "rgba(20,18,28,.72)"; ctx.fillRect(480 - w / 2, 378, w, 22);
      ctx.fillStyle = cor; ctx.fillText(texto, 480, 394);
      ctx.textAlign = "left";
    }
    if (!this.mouseTravado && this.podeMover && !this.modoToque) {
      ctx.font = "bold 14px Courier New"; ctx.textAlign = "center";
      ctx.fillStyle = "rgba(20,18,28,.7)"; ctx.fillRect(330, 690, 300, 22);
      ctx.fillStyle = "#ffe27a"; ctx.fillText("Clique na tela para olhar com o mouse", 480, 706);
      ctx.textAlign = "left";
    }
  }

  // ---------- minimapa (canto de cima, à direita) ----------
  montarMinimapa() {
    const mm = this.mapa.m, c = document.createElement("canvas");
    c.width = mm.largura; c.height = mm.altura;
    const g = c.getContext("2d"), img = g.createImageData(c.width, c.height);
    for (let y = 0; y < mm.altura; y++) {
      for (let x = 0; x < mm.largura; x++) {
        const k = COR_N[mm.linhas[y][x]] || [0, 0, 0], o = (y * mm.largura + x) * 4;
        img.data[o] = k[0]; img.data[o + 1] = k[1]; img.data[o + 2] = k[2]; img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    this.mini = c;
  }
  desenharMinimapa(ctx) {
    const R = 66, cx = 960 - R - 14, cy = 46 + R, Z = 4; // raio em px, 4 px por tile
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = "#14121c"; ctx.fill();
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(this.mini, cx - this.x * Z, cy - this.y * Z, this.mini.width * Z, this.mini.height * Z);
    ctx.globalAlpha = 1;
    for (const n of Object.values(this.moradores.npcs)) {
      ctx.fillStyle = "#ffd23a"; ctx.fillRect(cx + (n.x + 0.5 - this.x) * Z - 2, cy + (n.y + 0.5 - this.y) * Z - 2, 4, 4);
    }
    for (const b of this.mapa.ambiente?.bichos || []) {
      if (!b.tipo?.selvagem) continue;
      ctx.fillStyle = "#ff4a55"; ctx.fillRect(cx + (b.x / P - this.x) * Z - 2, cy + (b.y / P - this.y) * Z - 2, 4, 4);
    }
    // o Yanjiro: setinha apontando para onde ele olha
    ctx.translate(cx, cy); ctx.rotate(this.ang);
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1f1a24"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.stroke(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#3b3550"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    // norte
    ctx.fillStyle = "#ffe27a"; ctx.font = "bold 13px Courier New"; ctx.textAlign = "center";
    ctx.fillText("N", cx, cy - R + 12); ctx.textAlign = "left";
  }
}

