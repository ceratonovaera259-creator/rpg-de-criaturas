// Beta 4.0 · Parte 1: visão em PRIMEIRA PESSOA ("3D feito de 2D", técnica de raycasting).
// - O chão é a MESMA pintura da visão de cima (os pedaços do mapa.js), vista deitada em perspectiva.
// - Árvores, montanhas, casas, placas, ruínas, criaturas e moradores são os mesmos desenhos 2D,
//   de pé e sempre virados para o jogador (billboards), do mais longe para o mais perto.
// - O Yanjiro anda livre (não de quadradinho em quadradinho); cada vez que ele entra num tile novo,
//   o passo vai para o servidor como antes (batalhas, missões e save continuam iguais).
// Tecla V alterna com a visão de cima.

import { aj, nomeTecla, qual, traduzir } from "./ajustes.js";
import { spriteCriatura } from "./sprites.js";
import { spriteMorador } from "./moradores.js";
import { AMBIENTES, foraDaToca } from "./ambiente.js";
import { luz } from "./dia.js";
import { Relevo } from "./relevo.js";
import { Voxels } from "./voxels.js";
import { TEM_3D } from "./bichos3d.js";
import { hashMapa } from "./mapa.js";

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

// Beta 4.0 · Parte 6: árvores mais altas, textura, olhar pra cima/baixo, zoom e paisagem de verdade ao longe
// quanto cada desenho cresce de pé [largura, altura] (as árvores ficavam baixinhas).
// A montanha cresce pra cima mas afina: larga demais, ela tampava a tela inteira de perto.
const ALTURA = { T: [1.6, 2.1], B: [1.7, 2.3], A: [1.3, 1.5], c: [1.1, 1.4] };
const TEXTURA = new Set("TBAcRov".split(""));
// Parte 8: árvores viram lâminas cruzadas (como um asterisco visto de cima), fixas no chão
const ARVORES_X = new Set("TBA".split(""));
// Parte 7: o que virou relevo de verdade (montanhas e pedras, casas, baús e poços) e não é mais figura em pé
const NO_RELEVO = new Set("^hjXWHRUi".split(""));                // desenhos que ganham volume e textura
const INCL_CIMA = 0.72, INCL_BAIXO = 0.58; // até onde dá para olhar pra cima/baixo (fração da altura da tela; Parte 10: antes 0,4)
const ZOOM_MIN = 1, ZOOM_MAX = 2.6;
const LONGE_SIL = 90;            // até onde se vê a silhueta das montanhas e florestas (em tiles)
// altura (em tiles) do que aparece recortado no horizonte, preso no lugar dele no mapa
const SIL_ALT = { "^": 2, T: 2.7, B: 3, A: 3.6, C: 5, c: 2, Y: 3.2, U: 2, R: 1.4, h: 2.9, j: 2.9, o: 2.6, i: 2.2 };
const hash = (x, y) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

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
// mata em cada tipo de solo (números de solo do mapa.js): areia, neve, vulcão, espiritual, cinzas, desfiladeiro, chamas...
const COR_MATA = Object.fromEntries(Object.entries({ 2: "#8a8048", 3: "#7f9c96", 4: "#3a2a26", 8: "#2f7f96", 9: "#3a1618", 10: "#5e2a20",
  12: "#2f8a2c", 14: "#26382e", 15: "#5a6258", 16: "#4a261a", 17: "#8a8048" }).map(([k, v]) => [k, rgbN(v)]));
const COR_N = Object.fromEntries(Object.entries(COR_TILE).map(([k, v]) => [k, rgbN(v)]));
const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const pack = (r, g, b) => (LITTLE ? (255 << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 255) >>> 0;

// a tecla de fábrica da mesma função (as teclas podem ser trocadas nas configurações)
const codigo = (e) => { const k = traduzir(e); return k === null ? "" : /^[a-z]$/.test(k) ? "Key" + k.toUpperCase() : e.code; };

export class PrimeiraPessoa {
  constructor(canvas, mapa, moradores, criaturas, aoPasso) {
    this.tela = canvas; this.ctx = canvas.getContext("2d");
    this.mapa = mapa; this.moradores = moradores; this.criaturas = criaturas; this.aoPasso = aoPasso;
    this.ativa = false;
    this.x = 0; this.y = 0; this.ang = 0;
    this.baixo = document.createElement("canvas"); // tela interna em baixa resolução
    this.g = this.baixo.getContext("2d");
    this.zoom = 1;       // 1 = normal; maior = mais perto (o giro fica proporcionalmente mais lento)
    this.incl = 0;       // olhar pra cima (+) ou pra baixo (-), em fração da altura da tela
    this.dedos = new Map();
    this.resolucao(0);
    this.toque = null;   // analógico do celular: { x, y } de -1 a 1
    this.olhando = null; // dedo arrastando na tela para virar a cabeça
    this.chao = new Map();      // pixels de cada pedaço do chão já pintado (Uint32Array)
    this.objetos = new Map();   // desenho em pé de cada tile, recortado
    this.criat = new Map();     // criaturas em tamanho maior
    this.teclas = new Set();
    this.balanco = 0;
    this.montarMinimapa();

    addEventListener("keydown", (e) => {
      if (!this.ativa) return;
      this.teclas.add(codigo(e));
      if (e.code === "Home") this.incl = 0; // Home: olhar reto de novo
      if (["PageUp", "PageDown", "Home", "Equal", "Minus", "NumpadAdd", "NumpadSubtract"].includes(e.code)) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.teclas.delete(codigo(e)));
    addEventListener("blur", () => this.teclas.clear());
    addEventListener("mousemove", (e) => {
      if (!this.ativa || document.pointerLockElement !== this.tela) return;
      this.ang += (e.movementX * 0.0026) / this.zoom;
      this.olharVertical((-e.movementY * 0.0016) / this.zoom);
    });
    // rodinha do mouse: zoom
    canvas.addEventListener("wheel", (e) => {
      if (!this.ativa) return;
      e.preventDefault();
      this.zoomar(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
    canvas.addEventListener("click", () => {
      if (this.ativa && this.podeMover && document.pointerLockElement !== this.tela) this.tela.requestPointerLock?.();
    });
  }

  resolucao(i) {
    this.nivelRes = i;
    [W, H] = RESOLUCOES[i];
    this.aplicarZoom();
    this.baixo.width = W; this.baixo.height = H;
    this.img = this.g.createImageData(W, H);
    this.px32 = new Uint32Array(this.img.data.buffer);
    this.zb = new Float32Array(W * H); // distância de cada pixel (o que está mais perto tampa o resto)
  }
  // o zoom estreita o campo de visão: tudo cresce junto, na mesma proporção
  aplicarZoom() {
    this.plano = PLANO / this.zoom;
    F = W / 2 / this.plano;
  }
  zoomar(k) {
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.zoom * k));
    if (z === this.zoom) return;
    this.zoom = z;
    this.aplicarZoom();
    this.avisoZoom = performance.now() + 1200;
  }
  olharVertical(d) {
    if (!this.podeMover) return;
    this.incl = Math.min(INCL_CIMA, Math.max(-INCL_BAIXO, this.incl + d));
  }
  // se os quadros estão demorando, desenha com menos pixels (só piora, nunca fica trocando)
  medir(ms) {
    if (ms > 80) return; // um soluço (pintando um pedaço novo do chão, montando um modelo...) não é lentidão de verdade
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
    const distDedos = () => { const [a, b] = [...this.dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    tela.addEventListener("pointerdown", (e) => {
      if (!this.ativa || e.pointerType === "mouse") return;
      this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { tela.setPointerCapture(e.pointerId); } catch {}
      if (this.dedos.size === 2) { // dois dedos na tela: pinça = zoom
        this.olhando = null;
        this.pinca = { d: distDedos(), z: this.zoom };
        return;
      }
      if (!this.olhando && this.dedos.size === 1) this.olhando = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), andou: 0 };
    });
    tela.addEventListener("pointermove", (e) => {
      const d = this.dedos.get(e.pointerId);
      if (d) { d.x = e.clientX; d.y = e.clientY; }
      if (this.pinca && this.dedos.size === 2) { this.zoomar((this.pinca.z * distDedos() / this.pinca.d) / this.zoom); return; }
      const o = this.olhando;
      if (!o || o.id !== e.pointerId) return;
      const dx = e.clientX - o.x, dy = e.clientY - o.y;
      o.x = e.clientX; o.y = e.clientY; o.andou += Math.abs(dx) + Math.abs(dy);
      if (this.podeMover) this.ang += (dx * 0.0075) / this.zoom; // de lado vira; pra cima/baixo inclina a cabeça
      this.olharVertical((-dy * 0.0045) / this.zoom);
    });
    const soltar = (e) => {
      this.dedos.delete(e.pointerId);
      if (this.dedos.size < 2) this.pinca = null;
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
    this.relevo ??= new Relevo(m);
    this.vox ??= new Voxels(m, hashMapa);
    m.ambiente?.b3d.preparar(); m.ambiente?.sob?.s3d.preparar();
    this.x = m.pos.x + 0.5; this.y = m.pos.y + 0.5;
    this.ang = { direita: 0, baixo: Math.PI / 2, esquerda: Math.PI, cima: -Math.PI / 2 }[m.dir] ?? 0;
    this.tile = { x: m.pos.x, y: m.pos.y };
    this.ativa = true;
    this.incl = 0;
    this.chaoSuave = null;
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
    if (tx === this.tile.x && ty === this.tile.y) return false; // onde já está (para nunca ficar preso)
    return this.moradores.em(tx, ty); // ninguém atravessa os moradores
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
    if (k.has("ArrowLeft")) this.ang -= (VEL_GIRO * dt) / this.zoom;
    if (k.has("ArrowRight")) this.ang += (VEL_GIRO * dt) / this.zoom;
    if (k.has("PageUp")) this.olharVertical(0.9 * dt);
    if (k.has("PageDown")) this.olharVertical(-0.9 * dt);
    if (k.has("Equal") || k.has("NumpadAdd")) this.zoomar(Math.exp(1.6 * dt));
    if (k.has("Minus") || k.has("NumpadSubtract")) this.zoomar(Math.exp(-1.6 * dt));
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
    if (ci === this.ultCi) { const u = this.ultD; return u[(Y % CS) * u.w + (X % CS)]; } // o mesmo pedaço da última vez (quase sempre)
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
    this.ultCi = ci; this.ultD = d;
    return d[(Y % CS) * d.w + (X % CS)];
  }
  pintarFaltando() {
    if (this.faltando == null || this.pintando) return;
    const ci = this.faltando;
    this.faltando = null;
    if (this.mapa.pintor.vivo) { this.mapa.pintor.chao(ci); return; } // pinta fora da linha principal
    this.pintando = true;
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
    const r = cap && { ...cap, wx: (ox + cap.x0 + cap.w / 2) / P, ergue: ty + 1 - (oy + cap.y0 + cap.h) / P, k: ALTURA[c] || [1, 1] };
    if (r && (c === "T" || c === "B")) r.k = r.k.map((k) => k / this.mapa.arvoreDe(tx, ty).spr.fator); // na visão de cima elas cresceram; aqui já eram altas
    if (r && c === "A") r.k = r.k.map((k) => k / 1.8);
    if (r && TEXTURA.has(c)) r.c = this.texturizar(r.c, c, tx, ty);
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
    m.ctx = g; m.capturando = true;
    try { desenhar(); } finally { m.ctx = antes; m.capturando = false; }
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
  // Parte 6: dá volume e textura ao desenho em pé, sem deixar de ser pixel art.
  // O desenho dobra de resolução; a luz vem do alto à esquerda; as bordas ganham brilho e sombra;
  // folhas ganham tufos, pedra ganha camadas. O padrão é preso ao tile, então não "anda" com o jogador.
  texturizar(src, ch, tx, ty) {
    const w = src.width, h = src.height, S = 2, W2 = w * S, H2 = h * S;
    const sd = src.getContext("2d").getImageData(0, 0, w, h).data;
    const out = document.createElement("canvas");
    out.width = W2; out.height = H2;
    const og = out.getContext("2d"), oi = og.createImageData(W2, H2), od = oi.data;
    const folha = ch === "T" || ch === "B" || ch === "A", pedra = ch === "^" || ch === "R" || ch === "o" || ch === "v";
    const al = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : sd[(y * w + x) * 4 + 3]);
    for (let y = 0; y < H2; y++) {
      const sy = (y / S) | 0, fy = y / H2;
      for (let x = 0; x < W2; x++) {
        const sx = (x / S) | 0, i = (sy * w + sx) * 4;
        if (sd[i + 3] < 8) continue;
        let k = 1.1 - 0.24 * (x / W2) - 0.1 * fy; // volume: lado esquerdo e topo mais claros
        if (al(sx, sy - 1) < 8 || al(sx - 1, sy) < 8) k += 0.13; // borda que pega luz
        if (al(sx + 1, sy) < 8 || al(sx, sy + 1) < 8) k -= 0.13; // borda na sombra
        k += (hash(x + tx * 131, y + ty * 71) - 0.5) * 0.16;    // grão fino
        if (folha) k += (hash((x >> 2) + tx * 17, (y >> 2) + ty * 29) - 0.5) * 0.18; // tufos de folhas
        if (pedra) k += 0.07 * Math.sin(y * 0.5 + hash(x >> 3, ty) * 6) + (hash((x >> 3) + tx, (y >> 1) + ty) - 0.5) * 0.1; // camadas da rocha
        const o = (y * W2 + x) * 4;
        od[o] = Math.min(255, sd[i] * k); od[o + 1] = Math.min(255, sd[i + 1] * k); od[o + 2] = Math.min(255, sd[i + 2] * k);
        od[o + 3] = sd[i + 3];
      }
    }
    og.putImageData(oi, 0, 0);
    return out;
  }
  criatura(especie, quadro = 0) {
    const chave = especie + quadro;
    // Parte 9: desenhada em 96 px (antes 44): o mesmo bicho da batalha, com todos os detalhes
    if (!this.criat.has(chave)) this.criat.set(chave, spriteCriatura(especie, this.criaturas[especie], 96, quadro));
    return this.criat.get(chave);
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
    // Parte 11: os olhos sobem e descem com o chão (nas dunas)
    const alvo = this.relevo.chao(this.x, this.y);
    this.chaoSuave = this.chaoSuave == null ? alvo : this.chaoSuave + (alvo - this.chaoSuave) * Math.min(1, dt * 10);
    this.olho = OLHO + this.chaoSuave;
    this.mapa.atualizarPrimeiraPessoa(dt, t, this.x, this.y);
    const t0 = performance.now();
    this.desenhar(t);
    this.medir(performance.now() - t0);
  }

  desenhar(t) {
    const m = this.mapa, px = this.px32, zb = this.zb, rel = this.relevo;
    const dx = Math.cos(this.ang), dy = Math.sin(this.ang);
    const plx = -dy * this.plano, ply = dx * this.plano;
    // olhar pra cima/baixo sobe/desce o horizonte; o andar balança um pouquinho
    const hor = Math.round(H / 2 + this.incl * H + Math.sin(this.balanco) * 1.5);
    this.hor = hor;
    this.luz = luz();
    const L = this.luz, noite = L.noite;
    const { alto, horiz } = this.coresDoLugar();
    const neb = horiz;
    this.neb = neb;

    // céu (degradê) e, por cima, estrelas, sol, lua e nuvens; depois volta tudo para os pixels
    for (let y = 0; y < hor; y++) {
      const k = Math.max(0, 1 - (hor - y) / (H / 2)), cor = pack(alto[0] + (horiz[0] - alto[0]) * k, alto[1] + (horiz[1] - alto[1]) * k, alto[2] + (horiz[2] - alto[2]) * k);
      px.fill(cor, y * W, (y + 1) * W);
    }
    this.g.putImageData(this.img, 0, 0, 0, 0, W, Math.min(H, hor + 8));
    this.desenharCeu(t, hor, alto, horiz);
    const ceuAlt = Math.min(H, hor + 8);
    if (ceuAlt > 0) px.set(new Uint32Array(this.g.getImageData(0, 0, W, ceuAlt).data.buffer), 0);
    zb.fill(1e9);

    // chão em perspectiva (cada linha da tela é uma distância)
    const nebPack = pack(neb[0], neb[1], neb[2]);
    const r0x = dx - plx, r0y = dy - ply, r1x = dx + plx, r1y = dy + ply;
    for (let y = Math.max(0, hor); y < H; y++) {
      const dist = (this.olho * F) / (y - hor + 0.5);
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
      zb.fill(dist, o, o + W);
      for (let x = 0; x < W; x++, wx += sx, wy += sy, o++) {
        const X = wx | 0, Y = wy | 0;
        let c = this.pixelChao(X, Y), r, g, b;
        if (c) {
          if (LITTLE) { r = c & 255; g = (c >> 8) & 255; b = (c >> 16) & 255; } else { r = c >>> 24; g = (c >> 16) & 255; b = (c >> 8) & 255; }
        } else {
          const k = this.corTile(m.tile(X >> 4, Y >> 4), X >> 4, Y >> 4) || neb;
          r = k[0]; g = k[1]; b = k[2];
        }
        // Parte 7: sombra parada no chão (árvores, casas, pé das montanhas)
        const sm = 1 - rel.sombraEm(X, Y) * 0.0039;
        let lr = sombra * lumR * sm, lg = sombra * lumG * sm, lb = sombra * lumB * sm;
        if (r > 196 && b < 96 && g < 176) { // lava e brasas: pulsam e brilham no escuro
          const k = 1 + 0.16 * Math.sin(t * 3 + X * 0.21 + Y * 0.13);
          lr = lg = lb = sombra * k;
        } else if (b > r + 40 && b > 140) { // água: ondinhas de luz e brilhos passando
          const k = 1 + 0.07 * (Math.sin(t * 2.2 + X * 0.35 + Y * 0.21) + Math.sin(t * 1.6 - X * 0.17 + Y * 0.42));
          lr *= k; lg *= k; lb *= k;
          if (((X * 7 + Y * 13 + ((t * 3) | 0) * 31) % 131) === 0) { r = g = b = 230; }
        }
        if (dist < 5) { // Parte 11: grão fininho de perto (cada pixel do chão vira 4x4 pontinhos), para não ficar "quadradão"
          const q = (Math.imul((wx * 4) | 0, 374761393) + Math.imul((wy * 4) | 0, 668265263)) | 0;
          const gr = 1 + ((((Math.imul(q ^ (q >>> 13), 1274126177) >>> 24) & 255) / 255) - 0.5) * 0.14 * (1 - dist / 5);
          lr *= gr; lg *= gr; lb *= gr;
        }
        r *= lr; g *= lg; b *= lb;
        px[o] = pack((r > 255 ? 255 : r) * n1 + nr, (g > 255 ? 255 : g) * n1 + ng, (b > 255 ? 255 : b) * n1 + nb);
      }
    }
    this.pintarFaltando();
    // Parte 7: montanhas, pedras, casas, baús e poços de verdade, presos no chão
    rel.corChao = (X, Y) => this.pixelChao(X, Y);
    const topo = rel.desenhar({ px, zb, W, H, hor, F, x: this.x, y: this.y, ang: this.ang, plano: this.plano,
      olho: this.olho, longe: LONGE, neblina0: NEBLINA0, noite, neb, t });
    this.desenharLonge(hor, horiz, topo);
    // Parte 10: fósseis, flores, cogumelos, cactos... de verdade, feitos de cubinhos presos no chão
    this.vv = { px, zb, W, H, hor, F, x: this.x, y: this.y, ang: this.ang, olho: this.olho, noite, neb, longe: LONGE, neblina0: NEBLINA0 };
    this.desenharVoxels(this.vv, t);

    // tudo que fica em pé, do mais longe para o mais perto
    const lista = [];
    const invDet = 1 / (plx * dy - dx * ply);
    const projetar = (wx, wy) => {
      const rx = wx - this.x, ry = wy - this.y;
      const prof = invDet * (-ply * rx + plx * ry);
      if (prof < 0.3 || prof > LONGE + 2) return null;
      const lat = invDet * (dy * rx - dx * ry);
      return { prof, sx: (W / 2) * (1 + lat / prof), base: rel.chao(wx, wy) };
    };
    this.orcamento = 60;
    const R = LONGE + 1, cx = Math.floor(this.x), cy = Math.floor(this.y);
    for (let ty = cy - R; ty <= cy + R; ty++) {
      for (let tx = cx - R; tx <= cx + R; tx++) {
        const ch = m.tile(tx, ty);
        if (SO_CHAO.has(ch) || NO_RELEVO.has(ch) || !m.dentro(tx, ty) || (tx === cx && ty === cy)) continue; // onde ele pisa (porta do centro de cura) não aparece
        const p0 = projetar(tx + 0.5, ty + 0.5);
        if (!p0 || p0.sx < -W * 0.6 || p0.sx > W * 1.6) continue;
        const o = this.objeto(tx, ty);
        if (!o) continue;
        const p = projetar(o.wx, ty + 0.5);
        if (!p) continue;
        const w = (o.w / P) * o.k[0], h = (o.h / P) * o.k[1];
        if (ARVORES_X.has(ch)) { // Parte 8: árvore de lâminas cruzadas, presa no chão (não gira com o jogador)
          lista.push({ prof: p.prof, base: p.base, arvore: true, img: o.c, wx: o.wx, wy: ty + 0.5, w, h, ergue: o.ergue, giro: hash(tx, ty) * Math.PI, mata: ch === "B" });
          continue;
        }
        lista.push({ prof: p.prof, sx: p.sx, base: p.base, img: o.c, w, h, ergue: o.ergue });
      }
    }
    for (const b of m.ambiente?.bichos || []) { // criaturas selvagens
      if (!b.tipo?.selvagem || !b.especie) continue;
      const p = projetar(b.x / P, b.y / P);
      if (!p) continue;
      const anda = b.estado !== "parado", pula = anda ? Math.abs(Math.sin(b.fase * 2)) * 0.12 : 0;
      const quadro = anda ? Math.floor(b.fase * 4) % 2 : Math.floor(t * 0.9 + b.x * 0.37) % 2; // mexe mais devagar parado (respirando)
      lista.push({ prof: p.prof, sx: p.sx, base: p.base, img: this.criatura(b.especie, quadro), w: 1.4, h: 1.4, ergue: pula, espelho: b.dir < 0, a: b.a, sombra: 0.5, sr: 0.5 });
    }
    const npcs = Object.entries(this.moradores.npcs).filter(([id]) => id !== this.moradores.visitante?.npc).map(([id, n]) => ({ id, ...n }));
    if (this.moradores.visitante) npcs.push(this.moradores.visitante);
    for (const n of npcs) {
      const p = projetar(n.x + 0.5, n.y + 0.5);
      if (!p) continue;
      const f = this.mapa.finos.pegar(`gente-${n.visual}${Math.sin(t * 1.7 + n.x) > 0.97 ? "*" : ""}`);
      if (f) lista.push({ prof: p.prof, sx: p.sx, base: p.base, img: f.img, w: (f.width * 0.75) / P, h: (f.height * 0.75) / P, ergue: 0, sombra: 0.4, sr: 0.32 });
      else lista.push({ prof: p.prof, sx: p.sx, base: p.base, img: spriteMorador(n.visual, false), w: 14 / P, h: 20 / P, ergue: 0, sombra: 0.4, sr: 0.32, detalhe: true });
      const marca = n.id && this.moradores.marca(n.id);
      const bl = marca && this.balao(marca);
      if (bl) lista.push({ prof: p.prof - 0.01, sx: p.sx, base: p.base, img: bl.c, w: bl.w / P, h: bl.h / P, ergue: 20 / P + 0.12 + Math.sin(t * 3) * 0.04 });
    }
    this.poolI = {};
    this.vivos(lista, projetar, t);
    lista.sort((a, b) => b.prof - a.prof);
    // sombrinha no chão embaixo de quem anda (deixa o bicho "pisando" no chão, e não flutuando)
    for (const s of lista) if (s.sombra && s.prof < 13) this.sombraBicho(s);
    // o que é opaco vai do mais perto para o mais longe (o de trás nem chega a ser pintado: fica mais leve);
    // o que fica meio transparente (colado no rosto, sumindo na neblina) vai depois, do mais longe para o mais perto
    const desenhar = (s) => (s.arvore ? this.desenharArvore(s, noite, neb) : this.rasterizar(s, noite, neb));
    const transp = (s) => s.prof < 1.7 || s.prof > NEBLINA0 + 3 || (s.a ?? 1) < 0.98;
    for (let i = lista.length - 1; i >= 0; i--) if (!transp(lista[i])) desenhar(lista[i]);
    for (const s of lista) if (transp(s)) desenhar(s);
    this.g.putImageData(this.img, 0, 0);

    // partículas do clima e raios (por cima, mas escondidas atrás do que estiver mais perto)
    this.atualizarParticulas(this.dtUltimo || 0.016, t);
    const g = this.g;
    const parts = [];
    for (const q of this.particulas) {
      const p = projetar(q.x, q.y);
      if (!p || p.prof > 9 || p.prof < 0.7) continue; // colado na câmera vira um quadrado enorme: não desenha
      parts.push({ prof: p.prof, sx: p.sx, base: p.base, particula: q, w: q.tam, h: q.tam, ergue: q.z, luz: q.luz });
    }
    parts.sort((a, b) => b.prof - a.prof);
    for (const s of parts) {
      const esc = F / s.prof, lw = Math.min(Math.max(2, Math.round(W / 160)), Math.max(1, Math.round(s.w * esc))); // grão nunca maior que uns 3 px
      const x = Math.round(s.sx - lw / 2), y = Math.round(hor + this.olho * esc - s.ergue * esc - lw);
      if (x < 0 || y < 0 || x >= W || y >= H || zb[y * W + x] < s.prof) continue;
      let n = (s.prof - NEBLINA0) / (LONGE - NEBLINA0);
      n = n < 0 ? 0 : n > 1 ? 1 : n;
      g.globalAlpha = 1 - n * n;
      this.desenharParticula(g, s, x, y, lw, s.luz ? 0 : noite * 0.6 * Math.min(1, 0.3 + s.prof / 4.5));
    }
    g.globalAlpha = 1;
    this.vigiarRaios(projetar);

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
    if (this.avisoZoom > performance.now()) { // quanto de zoom está agora
      ctx.font = "bold 15px Courier New"; ctx.textAlign = "center";
      ctx.fillStyle = "rgba(20,18,28,.72)"; ctx.fillRect(420, 300, 120, 24);
      ctx.fillStyle = "#ffe27a"; ctx.fillText(`Zoom ${this.zoom.toFixed(1)}x`, 480, 317);
      ctx.textAlign = "left";
    }
  }

  // ---------- Parte 7: desenho em pé pixel a pixel, respeitando o que está na frente ----------
  // pixels (Uint32) de um desenho; os que mudam a cada quadro (bichos animados) são lidos de novo
  texDe(img, dinamico, detalhe) {
    this.cacheTex ??= new WeakMap(); this.cacheDet ??= new WeakMap();
    const cache = detalhe ? this.cacheDet : this.cacheTex;
    let tx = dinamico ? null : cache.get(img);
    if (tx) return tx;
    const g = img.getContext("2d", { willReadFrequently: true });
    tx = { d: new Uint32Array(g.getImageData(0, 0, img.width, img.height).data.buffer), w: img.width, h: img.height };
    if (detalhe) tx = this.detalhar(tx);
    if (!dinamico) {
      // em cada coluna do desenho, a primeira e a última linha com tinta (o resto é transparente e nem é olhado)
      const { d, w, h } = tx, v0 = new Int16Array(w), v1 = new Int16Array(w);
      for (let u = 0; u < w; u++) {
        let a = h, b = -1;
        for (let v = 0; v < h; v++) if ((d[v * w + u] >>> 24) >= 110) { if (v < a) a = v; b = v; }
        v0[u] = a; v1[u] = b;
      }
      tx.v0 = v0; tx.v1 = v1;
      cache.set(img, tx);
    }
    return tx;
  }
  // Parte 9: bichos, criaturas e moradores com mais detalhe. O desenho dobra de resolução e ganha volume:
  // mais claro em cima, brilho na borda de cima/esquerda (onde bate o sol), sombra na borda de baixo/direita
  // e um granulado fininho de pelo/pele. Continua sendo pixel art, só que mais "redondinho".
  detalhar(src) {
    const { d, w, h } = src, W2 = w * 2, H2 = h * 2, out = new Uint32Array(W2 * H2);
    const vazio = (x, y) => x < 0 || y < 0 || x >= w || y >= h || (d[y * w + x] >>> 24) < 110;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = d[y * w + x];
        if ((c >>> 24) < 110) continue;
        const r0 = c & 255, g0 = (c >> 8) & 255, b0 = (c >> 16) & 255;
        const contorno = r0 + g0 + b0 < 90; // o contorno escuro do desenho fica como está
        const cima = vazio(x, y - 1), esq = vazio(x - 1, y), baixo = vazio(x, y + 1), dir = vazio(x + 1, y);
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const X = x * 2 + sx, Y = y * 2 + sy;
            let k = 1.1 - 0.22 * (Y / H2);
            if (!contorno) {
              if ((sy === 0 && cima) || (sx === 0 && esq)) k += 0.16;
              if ((sy === 1 && baixo) || (sx === 1 && dir)) k -= 0.16;
              k += (hash(X * 3 + 7, Y * 5 + 3) - 0.5) * 0.1;
            } else k = 1;
            const r = Math.min(255, r0 * k), g = Math.min(255, g0 * k), b = Math.min(255, b0 * k);
            out[Y * W2 + X] = (255 << 24) | (b << 16) | (g << 8) | r;
          }
        }
      }
    }
    return { d: out, w: W2, h: H2 };
  }
  rasterizar(s, noite, neb) {
    const prof = s.prof, esc = F / prof, larg = s.w * esc, alt = s.h * esc;
    if (larg < 0.5 || alt < 0.5) return;
    const chao = this.hor + (this.olho - s.ergue - (s.base || 0)) * esc;
    const x0 = s.sx - larg / 2, y0 = chao - alt;
    const xa = Math.max(0, Math.round(x0)), xb = Math.min(W, Math.round(x0 + larg));
    const ya = Math.max(0, Math.round(y0)), yb = Math.min(H, Math.round(chao));
    if (xa >= xb || ya >= yb) return;
    let n = (prof - NEBLINA0) / (LONGE - NEBLINA0);
    n = n < 0 ? 0 : n > 1 ? 1 : n;
    // colado no rosto fica meio transparente, para não tampar a tela inteira
    const rosto = Math.min(1, Math.max(0.12, (prof - 0.45) / 1.1));
    const alfa = (s.a ?? 1) * (1 - n * n) * rosto;
    if (alfa <= 0.02) return;
    const tex = this.texDe(s.img, s.dinamico, s.detalhe), d = tex.d, tw = tex.w, th = tex.h;
    // noite (puxa para um azul escuro) e neblina, juntas numa conta só: cor * k + soma
    const e = s.luz ? 0 : noite * 0.6 * Math.min(1, 0.3 + prof / 4.5), nf = n > 0.05 ? n * 0.85 : 0;
    const k = (1 - e) * (1 - nf);
    const sr = (8 * e) * (1 - nf) + neb[0] * nf, sg = (12 * e) * (1 - nf) + neb[1] * nf, sb = (34 * e) * (1 - nf) + neb[2] * nf;
    const us = (this.colU && this.colU.length >= W) ? this.colU : (this.colU = new Int32Array(W));
    for (let x = xa; x < xb; x++) {
      let u = (((x + 0.5 - x0) / larg) * tw) | 0;
      if (u >= tw) u = tw - 1;
      us[x] = s.espelho ? tw - 1 - u : u;
    }
    const px = this.px32, zb = this.zb, cheio = alfa > 0.98, a1 = 1 - alfa;
    for (let y = ya; y < yb; y++) {
      let v = (((y + 0.5 - y0) / alt) * th) | 0;
      if (v >= th) v = th - 1;
      const lin = v * tw;
      for (let x = xa, o = y * W + xa; x < xb; x++, o++) {
        if (zb[o] <= prof) continue;
        const c = d[lin + us[x]];
        if ((c >>> 24) < 110) continue;
        let r = (c & 255) * k + sr, g = ((c >> 8) & 255) * k + sg, b = ((c >> 16) & 255) * k + sb;
        if (cheio) zb[o] = prof;
        else { const f = px[o]; r = r * alfa + (f & 255) * a1; g = g * alfa + ((f >> 8) & 255) * a1; b = b * alfa + ((f >> 16) & 255) * a1; }
        px[o] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
  }
  // ---------- Parte 8: árvores de verdade ----------
  // A árvore é feita de lâminas verticais que se cruzam no tronco (3 de perto, 2 de longe), cada uma
  // com o desenho da árvore. Elas ficam paradas no mundo: andando em volta, você vê a árvore de outro
  // ângulo, em vez de ela girar junto com você.
  desenharArvore(s, noite, neb) {
    // de longe, uma lâmina virada para o jogador já basta (ninguém nota o giro lá longe, e fica bem mais leve)
    if (s.prof > 8) return this.rasterizar({ ...s, sx: this.projetarX(s.wx, s.wy, s.prof) }, noite, neb);
    const n = s.prof < 6 && !s.mata ? 3 : 2, meia = s.w / 2; // na mata fechada, 2 lâminas bastam (tem árvore demais)
    for (let i = 0; i < n; i++) {
      const a = s.giro + (i * Math.PI) / n, cx = Math.cos(a) * meia, cy = Math.sin(a) * meia;
      this.lamina(s.img, s.wx - cx, s.wy - cy, s.wx + cx, s.wy + cy, s.ergue + (s.base || 0), s.ergue + (s.base || 0) + s.h, noite, neb, i % 2 === 1, a);
    }
  }
  projetarX(wx, wy, prof) {
    const dx = Math.cos(this.ang), dy = Math.sin(this.ang), plx = -dy * this.plano, ply = dx * this.plano;
    const inv = 1 / (plx * dy - dx * ply);
    return (W / 2) * (1 + (inv * (dy * (wx - this.x) - dx * (wy - this.y))) / prof);
  }
  // desenha uma lâmina vertical do ponto A ao ponto B do chão (z0 embaixo, z1 em cima), com perspectiva certa
  lamina(img, ax, ay, bx, by, z0, z1, noite, neb, espelho, ang) {
    const dx = Math.cos(this.ang), dy = Math.sin(this.ang), plx = -dy * this.plano, ply = dx * this.plano;
    const inv = 1 / (plx * dy - dx * ply);
    const prof = (x, y) => inv * (-ply * (x - this.x) + plx * (y - this.y));
    let pA = prof(ax, ay), pB = prof(bx, by), uA = 0, uB = 1;
    const PERTO = 0.2;
    if (pA < PERTO && pB < PERTO) return;
    if (pA < PERTO || pB < PERTO) { // corta o pedaço que fica atrás do Yanjiro
      const f = (PERTO - pA) / (pB - pA);
      const cx = ax + (bx - ax) * f, cy = ay + (by - ay) * f;
      if (pA < PERTO) { ax = cx; ay = cy; uA = f; pA = PERTO; } else { bx = cx; by = cy; uB = f; pB = PERTO; }
    }
    const tela = (x, y, p) => (W / 2) * (1 + (inv * (dy * (x - this.x) - dx * (y - this.y))) / p);
    let sA = tela(ax, ay, pA), sB = tela(bx, by, pB);
    if (sA > sB) { [sA, sB] = [sB, sA]; [pA, pB] = [pB, pA]; [uA, uB] = [uB, uA]; }
    const xa = Math.max(0, Math.round(sA)), xb = Math.min(W, Math.round(sB));
    if (xa >= xb) return;
    const tex = this.texDe(img, false), d = tex.d, tw = tex.w, th = tex.h;
    const px = this.px32, zb = this.zb, hor = this.hor, larg = sB - sA;
    const iA = 1 / pA, iB = 1 / pB;
    // luz: a lâmina virada para o sol (noroeste) fica um pouco mais clara
    const luzL = 0.9 + 0.12 * Math.abs(Math.cos(ang - 2.4));
    for (let x = xa; x < xb; x++) {
      const t = (x + 0.5 - sA) / larg, iz = iA + (iB - iA) * t, p = 1 / iz;
      const uF = ((uA * iA + (uB * iB - uA * iA) * t) / iz) * tw;
      let u = uF | 0;
      if (u >= tw) u = tw - 1; else if (u < 0) u = 0;
      if (espelho) u = tw - 1 - u;
      const esc = F * iz, yTopo = hor + (this.olho - z1) * esc, yPe = hor + (this.olho - z0) * esc, alt = yPe - yTopo;
      // Parte 15: de perto cada pixel do desenho vira um quadradão; então ele ganha textura por dentro
      // (agulhas/folhinhas e casca: pedacinhos 4x4 mais claros e mais escuros)
      const det = alt / th > 3 ? Math.min(1, (alt / th - 3) / 3) : 0, uQ = (uF * 4) | 0;
      if (tex.v1[u] < 0) continue; // coluna vazia
      const ya = Math.max(0, Math.round(yTopo + (tex.v0[u] * alt) / th)), yb = Math.min(H, Math.round(yTopo + ((tex.v1[u] + 1) * alt) / th));
      if (ya >= yb) continue;
      let n = (p - NEBLINA0) / (LONGE - NEBLINA0);
      n = n < 0 ? 0 : n > 1 ? 1 : n;
      const alfa = (1 - n * n) * Math.min(1, Math.max(0.12, (p - 0.45) / 1.1)); // colado no rosto fica meio transparente
      if (alfa <= 0.02) continue;
      const e = noite * 0.6 * Math.min(1, 0.3 + p / 4.5), nf = n > 0.05 ? n * 0.85 : 0;
      const k = (1 - e) * (1 - nf) * luzL;
      const sr = 8 * e * (1 - nf) + neb[0] * nf, sg = 12 * e * (1 - nf) + neb[1] * nf, sb = 34 * e * (1 - nf) + neb[2] * nf;
      const cheio = alfa > 0.98, a1 = 1 - alfa;
      const dv = th / alt;
      let vf = (ya + 0.5 - yTopo) * dv;
      for (let y = ya, o = ya * W + x; y < yb; y++, o += W, vf += dv) {
        if (zb[o] <= p) continue;
        let v = vf | 0;
        if (v >= th) v = th - 1;
        const c = d[v * tw + u];
        if ((c >>> 24) < 110) continue;
        let kk = k;
        if (det) {
          const vQ = (vf * 4) | 0, hq = (Math.imul(uQ, 73856093) ^ Math.imul(vQ + (uQ & 1) * 2, 19349663)) >>> 0;
          kk *= 1 + det * (((hq & 255) / 255) * 0.34 - 0.17 - ((vQ & 3) === 3 ? 0.08 : 0));
        }
        let r = (c & 255) * kk + sr, g = ((c >> 8) & 255) * kk + sg, b = ((c >> 16) & 255) * kk + sb;
        if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255;
        if (cheio) zb[o] = p;
        else { const f = px[o]; r = r * alfa + (f & 255) * a1; g = g * alfa + ((f >> 8) & 255) * a1; b = b * alfa + ((f >> 16) & 255) * a1; }
        px[o] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
  }

  // elipse escura no chão embaixo do bicho (some se ele estiver voando alto)
  sombraBicho(s) {
    const esc = F / s.prof, voo = Math.max(0, s.ergue);
    const forca = s.sombra * (1 - Math.min(1, voo / 2.5)) * (s.a ?? 1);
    if (forca < 0.03) return;
    const rx = (s.sr ?? s.w * 0.36) * esc, ry = Math.max(0.8, rx * Math.min(0.5, this.olho / s.prof));
    const cx = s.sx, cy = this.hor + (this.olho - (s.base || 0)) * esc;
    const px = this.px32, zb = this.zb;
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(H - 1, Math.ceil(cy + ry)); y++) {
      const fy = (y + 0.5 - cy) / ry;
      if (fy * fy >= 1) continue;
      const meia = rx * Math.sqrt(1 - fy * fy);
      for (let x = Math.max(0, Math.floor(cx - meia)), o = y * W + x; x <= Math.min(W - 1, Math.ceil(cx + meia)); x++, o++) {
        if (zb[o] < s.prof - 0.6) continue; // tem algo na frente
        const fx = (x + 0.5 - cx) / rx, q = 1 - (fx * fx + fy * fy);
        if (q <= 0) continue;
        const k = 1 - forca * Math.min(1, q * 2.5), c = px[o];
        px[o] = (255 << 24) | ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);
      }
    }
  }

  // ---------- Parte 2: céu (serras ao longe, nuvens, sol, lua e estrelas) ----------
  angColuna(x) { return this.ang + Math.atan(((2 * x) / W - 1) * this.plano); }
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
  }
  // Parte 6: o que fica além da neblina (montanhas, florestas, castelo, cachoeiras...) é tirado do PRÓPRIO mapa.
  // Antes eram serras pintadas no céu, que nunca chegavam mais perto e pareciam seguir o jogador.
  // Agora cada coluna da tela procura no mapa o que está naquela direção: andando, as montanhas crescem
  // e mudam de lugar na tela, como deve ser.
  // altura de cada tile vista de longe (0 = chão), calculada uma vez para o mapa todo
  alturasLonge() {
    if (this.altLonge) return this.altLonge;
    const mm = this.mapa.m, L = mm.largura, A = mm.altura, a = new Float32Array(L * A);
    for (let y = 0; y < A; y++) {
      for (let x = 0; x < L; x++) {
        const ch = mm.linhas[y][x], s = SIL_ALT[ch];
        if (ch === "^") a[y * L + x] = this.relevo.picoTile[y * L + x] * 0.9; // a mesma altura do relevo de perto
        else if (s) a[y * L + x] = s * (0.75 + 0.5 * hash(x, y)); // cada tile com uma altura (copa, castelo...)
      }
    }
    return (this.altLonge = a);
  }
  // cor de um tile (longe e no minimapa): as árvores seguem o chão onde estão (nada de mata verde no vulcão)
  corTile(ch, x, y) { return ((ch === "T" || ch === "B") && COR_MATA[this.mapa.soloT[y]?.[x]]) || COR_N[ch]; }
  // altura num ponto qualquer: mistura os 4 tiles em volta, então o contorno vira encosta e pico (e não bloco)
  alturaEm(px, py) {
    const mm = this.mapa.m, L = mm.largura, A = mm.altura, a = this.alturasLonge();
    const u = px - 0.5, v = py - 0.5, x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
    const at = (x, y) => (x < 0 || y < 0 || x >= L || y >= A ? 0 : a[y * L + x]);
    const h = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    return h > 0.05 ? h * (0.92 + 0.16 * hash(Math.floor(px * 3), Math.floor(py * 3))) : 0; // um pouco de rugosidade
  }
  desenharLonge(hor, horiz, topoRel) {
    const m = this.mapa, noite = this.luz.noite, px = this.px32, zb = this.zb;
    const comeco = LONGE - 2.5;
    for (let x = 0; x < W; x += 2) {
      const ac = this.angColuna(x + 1), rx = Math.cos(ac), ry = Math.sin(ac), cosd = Math.cos(ac - this.ang);
      // começa no chão, onde a neblina fecha (ou em cima do relevo de perto, se ele já tampou mais)
      let topo = Math.min(hor + (this.olho * F) / (comeco * cosd), topoRel[x], x + 1 < W ? topoRel[x + 1] : H);
      let d = comeco;
      while (d < LONGE_SIL && topo > 0) {
        const dd = d, wx = this.x + rx * d, wy = this.y + ry * d;
        d += d < 30 ? 0.3 : d < 55 ? 0.6 : 1.1;
        const altura = this.alturaEm(wx, wy);
        if (!altura) continue;
        const prof = dd * cosd, esc = F / prof;
        const y0 = Math.max(0, Math.round(hor + (this.olho - altura) * esc));
        if (y0 >= topo) continue; // escondido atrás do que está mais perto
        const tx = Math.floor(wx), ty = Math.floor(wy);
        let ch = m.tile(tx, ty);
        if (!SIL_ALT[ch]) ch = m.tile(Math.round(wx), Math.round(wy)); // na encosta, pega a cor do vizinho
        // cor do tile, com grão preso ao tile, sumindo na neblina conforme se afasta
        let f = (dd - comeco) / (LONGE_SIL - comeco);
        f = 0.5 + 0.42 * (f < 0 ? 0 : f > 1 ? 1 : f * (2 - f));
        const base = this.corTile(ch, tx, ty) || horiz, escuro = 1 - noite * 0.5;
        const v = (0.8 + 0.2 * hash(tx * 7, ty * 3)) * (0.82 + 0.06 * altura); // o alto pega mais luz
        const cor = (i, l) => Math.min(255, (base[i] * v * l * escuro) * (1 - f) + horiz[i] * f) | 0;
        const c1 = pack(cor(0, 1), cor(1, 1), cor(2, 1)), c2 = pack(cor(0, 1.3), cor(1, 1.3), cor(2, 1.3)); // fiozinho de luz no contorno
        const fim = Math.min(H, Math.ceil(topo));
        for (let y = y0; y < fim; y++) {
          for (let k = 0; k < 2 && x + k < W; k++) {
            const o = y * W + x + k;
            if (zb[o] <= prof) continue;
            px[o] = y === y0 ? c2 : c1; zb[o] = prof;
          }
        }
        topo = y0;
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
    for (const k in alvo) alvo[k] *= qual().part;
    if (!aj.tempestade) alvo.chuva = 0;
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
      const esc = F / p.prof, chao = this.hor + this.olho * esc, topo = -10;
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
    if (!c) { c = document.createElement("canvas"); c.width = cw; c.height = ch; c.getContext("2d", { willReadFrequently: true }); lista.push(c); }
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
    const por = (p, c, pe, ergue = 0, sombra = 0) => lista.push({ prof: p.prof, sx: p.sx, base: p.base, img: c, w: c.width / P, h: c.height / P, ergue: ergue - pe / P, dinamico: true, sombra: sombra ? 0.42 : 0, sr: sombra, detalhe: true });
    // bichos do campo, da floresta, do deserto... (as criaturas selvagens já têm o desenho grande)
    // Parte 12: animais redesenhados em 3D (cubinhos), virados para onde estão indo, com as pernas mexendo
    const vv = this.vv, b3 = amb.b3d;
    const em3d = (m, wx, wy, z, giro, sombra = 0, prof = null) => {
      const p = projetar(wx, wy);
      if (!p || p.prof > 16 || p.sx < -W * 0.5 || p.sx > W * 1.5) return true; // fora da vista: nada a fazer
      if (sombra && z < 1.2) this.sombraBicho({ prof: p.prof, sx: p.sx, sombra: 0.45, sr: sombra, ergue: z, base: p.base, a: 1 });
      this.vox.desenhar(vv, m, wx, wy, p.base + z, giro);
      return true;
    };
    const voo = (tipo, b) => b3.voo(tipo, [0, 1, 2, 1][Math.floor(b.fase * (tipo === "abutre" ? 3 : 10)) % 4]);
    for (const b of amb.bichos) {
      if (b.tipo.selvagem) continue;
      if (b.tipo.pula && b.estado !== "pulando") continue; // peixe só aparece saltando
      if (b.a > 0.3) {
        if (b.tipo.pula) { // peixe saltando
          const m = b3.modelo("peixe");
          if (m && em3d(m, b.x / P, b.y / P, Math.sin(b.p * Math.PI) * 0.9 - 0.08, b.dir > 0 ? 0 : Math.PI)) continue;
        } else if (b.tipo.voa === "bando" || b.tipo.voa === "circula" || b.tipo.voa === "morcego") {
          const tipo = b.tipo.voa === "circula" ? "abutre" : b.tipo.voa === "morcego" ? "morcego" : "bando", m = voo(tipo, b);
          const { x, y } = amb.posVoo(b), z = tipo === "abutre" ? 3.2 : tipo === "morcego" ? 1.3 + Math.sin(b.fase * 2) * 0.3 : 1.6 + (b.alt || 0) / P;
          if (m && em3d(m, x / P, y / P, z, amb.giro3d(b, x, y))) continue;
        } else if (!b.tipo.voa && TEM_3D.has(b.nome)) {
          const pose = amb.pose3d(b), m = b3.modelo(b.nome, pose, b.cor || 0);
          if (m) {
            let z = 0;
            if (b.tipo.anda === "salta" && pose[0] === "a") z = Math.max(0, Math.sin(b.fase * 9)) * 0.18; // o coelho pulando
            if (b.tipo.agua) z = -0.05 + Math.sin(b.fase * 2.2) * 0.01;                                   // o pato boiando
            let bx = b.x / P, giro = amb.giro3d(b);
            if (b.estado === "saindo" || b.estado === "entrando") { // grazius na toca: desliza e afunda
              const p = foraDaToca(b);
              z = -(1 - p) * 0.3; bx += b.dir * (b.estado === "saindo" ? 0.55 : -0.55) * p; giro = b.dir > 0 ? 0 : Math.PI;
            }
            em3d(m, bx, b.y / P, z, giro, b.tipo.agua ? 0 : Math.max(0.12, m.raio * 0.55));
            continue;
          }
        }
      }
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
      por(p, c, 6, 0, b.tipo.pula ? 0 : 0.28);
    }
    // esquilos nas pedras, cobras, pica-paus nos ninhos e esquilos espiando das tocas
    const e = m.especiais;
    if (e) {
      for (const [lista2, ativo] of [[e.pedrasEsquilo, (s) => s?.presente], [e.pedrasCobra, (s) => s && s.a > 0], [e.ninhos, (s) => s?.estado === "ninho"], [e.tocas, (s) => s?.fora]]) {
        for (const q of lista2 || []) {
          if (!ativo(q.st)) continue;
          const p = perto(q.x / P, q.ty + 0.62, 12);
          if (!p) continue;
          // o esquilo fica em cima da pedra (que agora é relevo de verdade, com a altura dela)
          const naPedra = lista2 === e.pedrasEsquilo ? this.relevo.picoTile[q.ty * this.relevo.L + Math.floor(q.x / P)] * 0.96 : null;
          // Parte 12: esquilo, cobra e pica-pau redesenhados (a toca continua mostrando só a cabecinha)
          const nome = lista2 === e.pedrasEsquilo ? "esquilo" : lista2 === e.pedrasCobra ? "cobra" : lista2 === e.ninhos ? "picapau" : null;
          const m = nome && b3.modelo(nome, "p");
          if (m) {
            const dir = nome === "cobra" ? (q.x < q.pedraX ? Math.PI : 0) : nome === "picapau" ? Math.PI : (q.st.dir > 0 ? 0 : Math.PI);
            const z = naPedra ?? (nome === "picapau" ? ((q.ty + 1) * P - q.y + 5) / P : 0);
            const wx = nome === "picapau" ? (q.x + 3) / P : q.x / P;
            if (!(nome === "cobra" && q.st.a < 0.4)) em3d(m, wx, q.ty + 0.62, z, dir);
            continue;
          }
          const c = this.vivo(40, 40, q.x, q.y, 4, () => amb.desenharFixos(q.ty, t));
          por(p, c, 4, naPedra ?? ((q.ty + 1) * P - q.y) / P);
        }
      }
    }
    // seres: golens, raposas e lobos espirituais, demônios, fantasmas, serpente... e os chefes
    const sob = amb.sob;
    if (sob) {
      const s3 = sob.s3d;
      for (const s of sob.seres) {
        const p = perto(s.x / P, s.y / P);
        if (!p) continue;
        // Parte 13: golens, raposas, lobos e demônios redesenhados; a serpente feita de gomos
        if (s.a > 0.3 && s.nome === "serpente" && s.corpo) {
          const cab = s3.cabecaSerpente();
          if (cab) {
            for (let i = s.corpo.length - 1; i >= 1; i--) {
              const q = s.corpo[i], g = s3.gomo(Math.min(3, Math.floor(i / 7)) * 2 + (i % 3 === 0 ? 1 : 0));
              if (g) em3d(g, q.x / P, q.y / P, 0.16 - Math.min(3, Math.floor(i / 7)) * 0.03 + Math.max(0, Math.sin(t * 4 - i * 0.5)) * 0.08, 0);
            }
            em3d(cab, s.x / P, s.y / P, 0.24 + Math.sin(t * 3) * 0.03, s.ang ?? 0, 0.3);
            continue;
          }
        } else if (s.a > 0.3 && s.nome === "fantasma") { // Parte 15: fantasma em 3D, flutuando
          const m = s.esp && s3.fantasma(s.esp, () => spriteCriatura(s.esp, this.criaturas[s.esp], 48, 0));
          if (m) { em3d(m, s.x / P, s.y / P, 0.25 + Math.sin(s.fase * 2) * 0.08, amb.giro3d(s), 0.35); continue; }
        } else if (s.a > 0.3) {
          const m = s3.modelo(s.nome, sob.pose3d(s));
          if (m) { em3d(m, s.x / P, s.y / P, 0, amb.giro3d(s), Math.max(0.2, m.raio * 0.45)); continue; }
        }
        por(p, this.vivo(96, 80, s.x, s.y, 8, () => sob.desenharSer(s, t)), 8, 0, 0.5);
      }
      for (const ch of sob.chefes) {
        const p = perto(ch.x / P, ch.ty + 0.6, 16);
        if (!p) continue;
        const m = s3.modelo(ch.tipo, "p");
        if (m) { em3d(m, ch.x / P, ch.ty + 0.6, ch.varanda ? ((ch.ty + 1) * P - ch.y) / P : 0, Math.PI / 2, ch.varanda ? 0 : 0.6); continue; }
        const c = this.vivo(128, 128, ch.x, ch.y, 8, () => sob.desenharDemonio(sob.spr.demonios[ch.tipo], ch.x, ch.y, 1, ch.fase, false, false));
        por(p, c, 8, ch.varanda ? ((ch.ty + 1) * P - ch.y) / P : 0, ch.varanda ? 0 : 0.8);
      }
      for (const d of sob.dragoes) {
        const p = perto(d.x / P, d.y / P, 18);
        if (!p) continue;
        const m = sob.d3d.modelo(d.nivel, sob.quadroDragao(d));
        if (m) { em3d(m, d.x / P, d.y / P, Math.max(2.2, d.alt / P), d.dir > 0 ? 0 : Math.PI); continue; }
        if (!sob.spr.dragoes[d.nivel]) continue;
        const c = this.vivo(112, 96, d.x, d.y - d.alt, 48, () => sob.desenharDragao(d));
        por(p, c, 48, Math.max(1.5, d.alt / P), 1.2);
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
        const m = s3.papagaio(b.cor, [0, 1, 2, 1][Math.floor(b.fase * 10) % 4]);
        if (m) { em3d(m, b.x / P, b.y / P, 1.8 + b.alt / P * 0.6, Math.atan2(b.vy || 0, b.vx || b.dir)); continue; }
        por(p, this.vivo(24, 24, b.x, b.y - b.alt, 12, () => sob.desenharAve(b)), 12, b.alt / P);
      }
    }
  }

  // ---------- Parte 10: miniaturas em voxel ----------
  desenharVoxels(v, t) {
    const vox = this.vox, m = this.mapa, dx = Math.cos(this.ang), dy = Math.sin(this.ang);
    const frente = (wx, wy, r) => (wx - this.x) * dx + (wy - this.y) * dy > -r;
    // fósseis gigantes (os enterrados mostram só a parte de cima, saindo do montinho de areia)
    this.moradores.fosseis.forEach((f, i) => {
      const wx = f.x + 0.5, wy = f.y + 0.625;
      if (Math.hypot(wx - this.x, wy - this.y) > LONGE + 2 || !frente(wx, wy, 2.5)) return;
      const giro = (hash(f.x, f.y) - 0.5) * 0.7;
      const base = this.relevo.chao(wx, wy);
      vox.desenhar(v, vox.monte(f.enterrado), wx, wy, base, giro);
      const mod = vox.fossil(f.tipo);
      if (mod) vox.desenhar(v, mod, wx, wy, base + (f.enterrado ? -mod.zMax * (f.tipo === "presa" ? 0.3 : f.tipo === "cranio" ? 0.28 : 0.42) : 0), giro, f.enterrado ? base + 0.03 : -1);
      if (this.moradores.marcado(i)) vox.desenhar(v, vox.bandeira(t), wx + 1.125, wy - 0.25, this.relevo.chao(wx + 1.125, wy - 0.25));
    });
    // plantinhas: só perto (são pequenas; de longe nem dá para ver)
    const R = 10, cx = Math.floor(this.x), cy = Math.floor(this.y);
    for (let ty = cy - R; ty <= cy + R; ty++) {
      for (let tx = cx - R; tx <= cx + R; tx++) {
        if (!frente(tx + 0.5, ty + 0.5, 0.8)) continue;
        const d = Math.hypot(tx + 0.5 - this.x, ty + 0.5 - this.y);
        if (d > R) continue;
        for (const e of vox.doTile(tx, ty)) vox.desenhar(v, e.m, e.wx, e.wy, (e.base ??= this.relevo.chao(e.wx, e.wy)), e.giro);
        if (d < 7) { const tf = vox.tufos(tx, ty); if (tf) for (const e of tf) vox.desenhar(v, e.m, e.wx, e.wy, 0, e.giro); } // Parte 11: grama de pé
      }
    }
    void m;
  }

  // placa por perto: mostra para onde vai cada caminho (como na visão de cima)
  desenharPlaca(ctx) {
    for (const m of this.mapa.murais) { // o bilhete do mural
      const d = Math.hypot(this.x - (m.x + 0.5), this.y - (m.y + 0.5));
      if (d < 2.4) this.mapa.balaoDoMural(ctx, m, 800, 330, Math.min(1, (2.4 - d) * 2), this.mapa.muralPerto(this.mapa.pos) === m);
    }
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
      texto = perto ? `${nomeTecla("E")} · falar com ${n.nome}` : `${n.nome} (chegue mais perto)`;
    } else if (alvo?.tipo === "selvagem") {
      cor = "#ff6a6a";
      const nome = this.criaturas[alvo.ref.especie]?.nome || "Criatura";
      texto = alvo.dist < 2.6 ? `${nomeTecla("E")} · batalhar com ${nome} selvagem` : `${nome} selvagem`;
    } else if (alvo?.tipo === "bicho" && this.temCamera) {
      cor = "#9ae8ff";
      const nm = this.nomeAlvo?.(alvo.ref.nome) || alvo.ref.nome;
      texto = `${nomeTecla("F")} · fotografar ${nm[0].toUpperCase() + nm.slice(1)}`;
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
        const k = this.corTile(mm.linhas[y][x], x, y) || [0, 0, 0], o = (y * mm.largura + x) * 4;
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

