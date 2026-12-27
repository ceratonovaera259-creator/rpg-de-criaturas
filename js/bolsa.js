// Bolsa Dimensional (Beta 1.0 Parte 3): onde ficam as criaturas que não cabem no time.
//
// Tecla B (ou o botão B no celular): uma rachadura prateada corre pela tela, se abre numa
// fenda com um espaço cinza-prateado girando lá dentro, e as criaturas guardadas aparecem.
// Dá para trocar uma criatura da bolsa por uma do time, levar uma para o time (se tiver vaga)
// ou guardar uma do time na bolsa. Fechar faz a fenda se fechar de novo.

import { aj } from "./ajustes.js";

const $ = (id) => document.getElementById(id);
const W = 960, H = 720;
const DUR_RACHA = 0.55, DUR_ABRE = 0.75, DUR_FECHA = 0.5, DUR_SOME = 0.22;
const suave = (v) => 1 - (1 - v) ** 3;

function gerador(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// Tela de apoio com o tamanho pedido
function tela(w, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }

// Nuvem prateada em espiral, pintada uma vez só (depois é só girar a imagem)
function pintarNuvem(seed, bracos, cores) {
  const [c, g] = tela(640), r = gerador(seed);
  for (let i = 0; i < 520; i++) {
    const t = r() ** 0.75, braco = Math.floor(r() * bracos) * (Math.PI * 2 / bracos);
    const ang = braco + t * 4.6 + (r() - 0.5) * (0.9 - t * 0.3), d = 14 + t * 290;
    const x = 320 + Math.cos(ang) * d, y = 320 + Math.sin(ang) * d, raio = 10 + r() * 46 * (0.4 + t);
    const cor = cores[Math.floor(r() * cores.length)], f = Math.min(1, (320 - d) / 70) * (0.05 + r() * 0.1);
    if (f <= 0) continue;
    const gr = g.createRadialGradient(x, y, 0, x, y, raio);
    gr.addColorStop(0, `rgba(${cor},${f.toFixed(3)})`); gr.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = gr;
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  }
  return c;
}

// Linha quebrada de verdade: divide cada pedaço ao meio e desvia (como vidro trincando)
function quebrar(r, a, b, desvio, vezes) {
  let l = [a, b];
  for (let k = 0; k < vezes; k++) {
    const n = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const p = l[i - 1], q = l[i], dx = q.x - p.x, dy = q.y - p.y, m = (r() - 0.5) * desvio;
      n.push({ x: (p.x + q.x) / 2 - dy * m, y: (p.y + q.y) / 2 + dx * m }, q);
    }
    l = n;
  }
  return l;
}

export class BolsaDimensional {
  constructor({ D, api, som, desenharCriatura, tipoTag, aoMudar, avisar }) {
    Object.assign(this, { D, api, som, desenharCriatura, tipoTag, aoMudar, avisar });
    this.el = $("bolsa");
    this.cv = $("fenda");
    this.ctx = this.cv.getContext("2d");
    this.aberta = false;
    this.fase = "fechada";
    this.sel = null;
    $("bolsa-fechar").onclick = () => this.fechar();
  }

  // ---------- Abrir / fechar ----------
  abrir(estado) {
    if (this.aberta) return;
    this.estado = estado;
    this.aberta = true;
    this.sel = null;
    this.querFechar = false;
    this.criarRachadura();
    this.el.classList.remove("oculto");
    $("bolsa-conteudo").classList.add("oculto");
    $("bolsa-conteudo").classList.remove("aparece");
    this.fase = "abrindo";
    this.t0 = performance.now();
    this.som?.tocar("fenda", 1);
    this.som?.bolsaAmbiente?.(true);
    this.montar();
    cancelAnimationFrame(this.raf);
    const passo = (agora) => { this.desenhar(agora); if (this.fase !== "fechada") this.raf = requestAnimationFrame(passo); };
    this.raf = requestAnimationFrame(passo);
  }

  fechar() {
    if (!this.aberta || this.fase === "fechando") return;
    if (this.fase === "abrindo") { this.querFechar = true; return; } // fecha assim que terminar de abrir
    this.querFechar = false;
    this.fase = "fechando";
    this.t0 = performance.now();
    $("bolsa-conteudo").classList.add("oculto");
    this.som?.tocar("fendaFecha", 1);
    this.som?.bolsaAmbiente?.(false);
  }

  // A rachadura atravessa a tela na diagonal, com galhos que vão afinando e se dividindo
  criarRachadura() {
    const r = gerador(Math.floor(Math.random() * 1e9) + 1);
    const p0 = { x: 40, y: 270 + r() * 50 }, p1 = { x: W - 40, y: 400 + r() * 50 };
    this.pontos = quebrar(r, p0, p1, 0.34, 6);
    this.pontos.forEach((p, i, l) => { p.t = i / (l.length - 1); p.s = (r() - 0.5) * 2; p.s2 = (r() - 0.5) * 2; });
    this.cx = W / 2; this.cy = (p0.y + p1.y) / 2;
    this.nuvens ??= [
      pintarNuvem(77, 3, ["236,241,250", "196,205,222", "150,160,184"]),
      pintarNuvem(1234, 4, ["255,255,255", "186,196,230", "214,206,240"]),
    ];

    // a trinca é pintada uma vez, com brilho; na tela ela só vai sendo revelada do meio para as pontas
    const [c, g] = tela(W, H);
    const galhos = [];
    const ramo = (de, ang, tam, larg, nivel) => {
      const ate = { x: de.x + Math.cos(ang) * tam, y: de.y + Math.sin(ang) * tam }, l = quebrar(r, de, ate, 0.5, 4);
      galhos.push({ l, larg });
      if (nivel > 0) for (let k = 0; k < 2; k++) ramo(l[4 + Math.floor(r() * 10)], ang + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.6), tam * (0.4 + r() * 0.25), larg * 0.6, nivel - 1);
    };
    const base = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    for (let k = 0; k < 15; k++) ramo(this.pontos[4 + Math.floor(r() * (this.pontos.length - 8))], base + (k % 2 ? 1 : -1) * (0.5 + r() * 0.9) + (r() < 0.4 ? Math.PI : 0), 60 + r() * 130, 4.2, 2);
    const cunha = (l, larg, cor, meio) => { // traço que afina: polígono, não linha
      const lado = (s) => l.map((p, i) => {
        const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, t = i / (l.length - 1);
        const w = larg * (meio ? Math.sin(Math.PI * t) ** 0.6 : 1 - t) * 0.5 * s;
        return [p.x - ((b.y - a.y) / d) * w, p.y + ((b.x - a.x) / d) * w];
      });
      g.fillStyle = cor; g.beginPath();
      [...lado(1), ...lado(-1).reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fill();
    };
    g.shadowColor = "rgba(190,205,255,.95)"; g.shadowBlur = 22;
    cunha(this.pontos, 13, "#dfe6f6", true);
    g.shadowBlur = 9;
    for (const { l, larg } of galhos) cunha(l, larg, "rgba(214,222,240,.9)");
    g.shadowBlur = 0;
    g.translate(2, 2); cunha(this.pontos, 9, "#4a5068", true); g.translate(-2, -2); // o fundo escuro da trinca
    cunha(this.pontos, 6, "#ffffff", true);
    for (const { l, larg } of galhos) cunha(l, larg * 0.45, "#ffffff");
    this.trinca = c;

    // cacos de vidro que voam quando a fenda se abre (e voltam quando ela fecha)
    this.cacos = Array.from({ length: 46 }, () => {
      const p = this.pontos[Math.floor(r() * this.pontos.length)], lado = r() < 0.5 ? -1 : 1, tam = 7 + r() ** 2 * 34;
      return { x: p.x, y: p.y, vx: (p.x - this.cx) * 0.5 + (r() - 0.5) * 260, vy: lado * (140 + r() * 420), g: r() * 6.28, vg: (r() - 0.5) * 9, vira: 3 + r() * 7,
        f: [0, 1, 2].map((k) => { const a = k * 2.1 + r() * 0.9; return [Math.cos(a) * tam * (0.5 + r() * 0.6), Math.sin(a) * tam * (0.5 + r() * 0.6)]; }) };
    });
    this.estrelas = Array.from({ length: 130 }, () => ({ a: r() * 6.28, d: 0.15 + r() * 1.1, z: r(), v: 0.05 + r() * 0.09, s: r() }));
    // cristais flutuando em volta, longe e perto
    this.cristais = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * 6.28 + r() * 0.3, d: 250 + r() * 200, z: 0.35 + r() * 0.75, v: (0.03 + r() * 0.05) * (r() < 0.5 ? -1 : 1), g: r() * 6.28, l: 0.28 + r() * 0.2, h: 30 + r() * 34, b: r() * 6.28 }))
      .sort((p, q) => p.z - q.z);
  }

  // ---------- Desenho da fenda ----------
  desenhar(agora) {
    const ctx = this.ctx, t = (agora - this.t0) / 1000, tempo = agora / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    let racha = 1, abre = 1, trinca = 0, clarao = 0, caco = -1;
    if (this.fase === "abrindo") {
      racha = Math.max(0, Math.min(1, t / DUR_RACHA));
      racha = racha < 0.45 ? racha * 0.6 : 0.27 + suave((racha - 0.45) / 0.55) * 0.73; // trinca, segura um instante e corre
      abre = Math.max(0, Math.min(1, (t - DUR_RACHA) / DUR_ABRE));
      trinca = 1 - Math.min(1, abre * 2.5);
      if (abre > 0) { caco = t - DUR_RACHA; clarao = Math.max(0, 1 - caco / 0.3); }
      const treme = !aj.tremor ? 0 : abre > 0 ? (1 - abre) * 9 : racha * 3; // o espaço treme quando quebra
      ctx.translate(Math.sin(tempo * 91) * treme, Math.cos(tempo * 77) * treme);
      if (abre > 0.62 && $("bolsa-conteudo").classList.contains("oculto")) {
        $("bolsa-conteudo").classList.remove("oculto");
        $("bolsa-conteudo").classList.add("aparece");
      }
      if (abre >= 1) { this.fase = "aberta"; if (this.querFechar) this.fechar(); }
    } else if (this.fase === "fechando") {
      const f = Math.min(1, Math.max(0, t / DUR_FECHA));
      abre = 1 - f * f * (3 - 2 * f);
      trinca = Math.max(0, (f - 0.6) / 0.4);
      racha = f < 1 ? 1 : Math.max(0, 1 - (t - DUR_FECHA) / DUR_SOME);
      caco = (1 - f) * 0.8;
      if (f >= 1) { clarao = racha * 0.35; caco = -1; }
      if (t > DUR_FECHA + DUR_SOME) {
        this.fase = "fechada";
        this.aberta = false;
        this.som?.bolsaAmbiente?.(false);
        this.el.classList.add("oculto");
        return;
      }
    }
    const a = this.fase === "fechando" ? abre : suave(abre);
    ctx.fillStyle = `rgba(7,7,16,${(0.25 + 0.5 * a) * Math.min(1, racha * 2)})`; // o mundo escurece em volta
    ctx.fillRect(-20, -20, W + 40, H + 40);
    if (a > 0) this.desenharFenda(a, tempo);
    if (trinca > 0) { // a trinca sendo revelada do meio para as pontas
      ctx.save();
      ctx.beginPath(); ctx.arc(this.cx, this.cy, 20 + racha * 560, 0, 7); ctx.clip();
      ctx.globalAlpha = trinca * (0.85 + 0.15 * Math.sin(tempo * 50));
      ctx.drawImage(this.trinca, 0, 0);
      ctx.restore();
      if (this.fase === "abrindo" && racha < 1 && racha > 0) for (const s of [-1, 1]) this.ponta(0.5 + s * racha * 0.5, tempo);
    }
    if (caco >= 0) this.desenharCacos(caco, tempo);
    if (clarao > 0) {
      const g = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, 620);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * clarao})`); g.addColorStop(0.4, `rgba(214,224,255,${0.5 * clarao})`); g.addColorStop(1, "rgba(200,210,255,0)");
      ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  ponta(t, tempo) { // brilho na ponta que ainda está correndo
    const ctx = this.ctx, p = this.pontos[Math.max(0, Math.min(this.pontos.length - 1, Math.round(t * (this.pontos.length - 1))))];
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(200,214,255,.7)"); g.addColorStop(1, "rgba(180,200,255,0)");
    ctx.fillStyle = g; ctx.fillRect(p.x - 34, p.y - 34, 68, 68);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let k = 0; k < 7; k++) { const a = k * 2.4 + tempo * 31, d = 10 + ((k * 37 + tempo * 400) % 34); ctx.moveTo(p.x + Math.cos(a) * d * 0.5, p.y + Math.sin(a) * d * 0.5); ctx.lineTo(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); }
    ctx.stroke();
  }

  desenharCacos(t, tempo) {
    const ctx = this.ctx, some = Math.max(0, 1 - t / 0.95);
    if (some <= 0) return;
    for (const c of this.cacos) {
      const d = 1 - Math.exp(-t * 2.6); // sai rápido e vai freando
      ctx.save();
      ctx.translate(c.x + c.vx * d, c.y + c.vy * d);
      ctx.rotate(c.g + c.vg * t);
      ctx.scale(1, Math.cos(c.vira * t)); // vira no ar
      ctx.globalAlpha = some;
      ctx.beginPath(); c.f.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = Math.sin(c.g + t * c.vira * 2) > 0.3 ? "rgba(255,255,255,.85)" : "rgba(176,190,224,.5)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    }
  }

  // As duas bordas da rachadura se afastam (mais no meio que nas pontas), quebradas como vidro
  borda(a, lado, folga = 0) {
    return this.pontos.map((p) => {
      const forma = Math.sin(Math.PI * p.t) ** 0.42, serra = (lado < 0 ? p.s : p.s2) * 15 * forma * a;
      return { x: p.x + (p.x - this.cx) * 0.04 * a, y: p.y + (this.cy - p.y) * a * 0.55 + lado * ((342 * a + folga) * forma + serra) };
    });
  }
  caminho(cima, baixo) {
    const ctx = this.ctx;
    ctx.beginPath();
    cima.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    for (let i = baixo.length - 1; i >= 0; i--) ctx.lineTo(baixo[i].x, baixo[i].y);
    ctx.closePath();
  }

  desenharFenda(a, tempo) {
    const ctx = this.ctx, cima = this.borda(a, -1), baixo = this.borda(a, 1), cx = this.cx, cy = this.cy;
    ctx.save();
    this.caminho(cima, baixo);
    ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 560);
    g.addColorStop(0, "#7f89a6"); g.addColorStop(0.25, "#626b87"); g.addColorStop(0.6, "#3a4058"); g.addColorStop(1, "#171a2a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // nuvens girando em profundidades diferentes
    const nuvem = (img, giro, ex, ey, alfa) => {
      ctx.save(); ctx.globalAlpha = alfa; ctx.translate(cx, cy); ctx.scale(ex, ey); ctx.rotate(giro); ctx.drawImage(img, -320, -320); ctx.restore();
    };
    nuvem(this.nuvens[0], -tempo * 0.05, 2.1, 1.45, 0.6);
    nuvem(this.nuvens[1], -tempo * 0.11, 1.5, 1.05, 0.6);
    // poeira de estrelas caindo para o centro, com rastro
    ctx.lineCap = "round";
    for (const e of this.estrelas) {
      const d = 1 - ((tempo * e.v + e.z) % 1), ang = e.a - (1 - d) * 1.6, R = d * e.d * 560;
      const x = cx + Math.cos(ang) * R, y = cy + Math.sin(ang) * R * 0.72, k = 1 + 0.045 * (1 + e.s);
      ctx.strokeStyle = `rgba(255,255,255,${(Math.min(1, (1 - d) * 5) * Math.min(1, R / 90) * (0.35 + 0.6 * e.s)).toFixed(3)})`;
      ctx.lineWidth = 0.8 + e.s * 2 * d + 0.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx + Math.cos(ang + 0.03) * R * k, cy + Math.sin(ang + 0.03) * R * k * 0.72); ctx.stroke();
    }
    const pulso = 1 + 0.08 * Math.sin(tempo * 1.7), n = ctx.createRadialGradient(cx, cy, 0, cx, cy, 210 * pulso); // o coração da bolsa
    n.addColorStop(0, "rgba(255,255,255,.5)"); n.addColorStop(0.3, "rgba(232,238,255,.2)"); n.addColorStop(1, "rgba(220,228,255,0)");
    ctx.fillStyle = n; ctx.fillRect(cx - 230, cy - 230, 460, 460);
    for (const c of this.cristais) this.cristal(c, tempo, a);
    // sombra da borda para dentro: dá espessura ao buraco
    ctx.lineJoin = "round";
    for (const [larg, alfa] of [[46, 0.12], [26, 0.18], [12, 0.3]]) { ctx.strokeStyle = `rgba(10,11,24,${alfa})`; ctx.lineWidth = larg; this.caminho(cima, baixo); ctx.stroke(); }
    ctx.restore();
    // vidro da borda: bisel claro por fora, franja colorida e o fio branco
    const fora = [this.borda(a, -1, 11), this.borda(a, 1, 11)];
    [[cima, fora[0]], [baixo, fora[1]]].forEach(([dentro, f], lado) => {
      for (let i = 1; i < dentro.length; i++) {
        const luz = 0.35 + 0.4 * Math.abs(Math.sin(i * 1.7 + lado * 2 + tempo * 0.8));
        ctx.fillStyle = i % 3 ? `rgba(196,208,236,${luz})` : `rgba(255,255,255,${luz + 0.15})`;
        ctx.beginPath(); ctx.moveTo(dentro[i - 1].x, dentro[i - 1].y); ctx.lineTo(dentro[i].x, dentro[i].y); ctx.lineTo(f[i].x, f[i].y); ctx.lineTo(f[i - 1].x, f[i - 1].y); ctx.fill();
      }
      for (const [l, larg, cor, dy] of [[f, 9, "rgba(170,190,255,.16)", 0], [f, 1.4, "rgba(150,220,255,.8)", -1.5], [f, 1.4, "rgba(214,170,255,.7)", 1.5], [dentro, 2.2, "#ffffff", 0]]) {
        ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.beginPath();
        l.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + dy) : ctx.moveTo(p.x, p.y + dy)));
        ctx.stroke();
      }
    });
  }

  cristal(c, tempo, a) { // cristal facetado, meio transparente
    const ctx = this.ctx, ang = c.a + tempo * c.v, d = c.d * (1.6 - 0.6 * a);
    ctx.save();
    ctx.translate(this.cx + Math.cos(ang) * d, this.cy + Math.sin(ang) * d * 0.66 + Math.sin(tempo * 0.9 + c.b) * 8);
    ctx.rotate(Math.sin(tempo * 0.4 + c.g) * 0.5 + c.g);
    ctx.scale(c.z, c.z);
    const h = c.h, w = h * c.l, m = w * 0.35 * Math.sin(tempo * 0.7 + c.b); // a aresta do meio anda: parece girar
    const face = (cor, pts) => { ctx.fillStyle = cor; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.fill(); };
    ctx.globalAlpha = 0.45 + 0.5 * Math.min(1, c.z);
    face("#eef3ff", [[0, -h], [m, -h * 0.45], [m, h * 0.5], [0, h * 0.85], [-w, h * 0.45], [-w, -h * 0.4]]);
    face("#98a4c6", [[0, -h], [m, -h * 0.45], [m, h * 0.5], [0, h * 0.85], [w, h * 0.45], [w, -h * 0.4]]);
    face("rgba(255,255,255,.75)", [[0, -h], [m, -h * 0.45], [-w, -h * 0.4]]);
    face("rgba(196,206,236,.8)", [[0, -h], [m, -h * 0.45], [w, -h * 0.4]]);
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m, -h * 0.45); ctx.lineTo(m, h * 0.5); ctx.stroke();
    ctx.restore();
  }

  // ---------- Conteúdo ----------
  atualizar(estado) {
    this.estado = estado;
    if (this.aberta) this.montar();
  }

  cartao(c, lado, i) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cartao-bolsa" + (this.sel && this.sel.lado === lado && this.sel.i === i ? " selecionado" : "");
    const pct = (100 * c.hp) / c.hp_max;
    b.style.setProperty("--atraso", `${-(i * 0.7 + (lado === "time" ? 0.35 : 0)).toFixed(2)}s`); // cada uma flutua no seu tempo
    b.innerHTML = `<span class="capsula"><canvas width="80" height="80"></canvas></span><b>${c.nome}</b><span class="nv">Nv ${c.nivel} ${this.tipoTag(c.tipo)}</span>
      <span class="barra"><span class="hp${pct < 20 ? " baixo" : pct < 50 ? " medio" : ""}" style="width:${pct}%"></span></span>`;
    this.desenharCriatura(b.querySelector("canvas"), c.especie, this.D.criaturas[c.especie]);
    b.onclick = () => this.clicar(lado, i);
    return b;
  }

  montar() {
    const e = this.estado, lista = $("bolsa-lista"), time = $("bolsa-time"), acoes = $("bolsa-acoes");
    lista.innerHTML = ""; time.innerHTML = ""; acoes.innerHTML = "";
    if (!e.caixa.length) {
      const p = document.createElement("p");
      p.className = "dica";
      p.textContent = "A bolsa está vazia. Quando o time estiver cheio (6), as criaturas capturadas vêm para cá.";
      lista.appendChild(p);
    }
    e.caixa.forEach((c, i) => lista.appendChild(this.cartao(c, "bolsa", i)));
    e.time.forEach((c, i) => time.appendChild(this.cartao(c, "time", i)));
    for (let i = e.time.length; i < 6; i++) {
      const vaga = document.createElement("button");
      vaga.type = "button";
      vaga.className = "cartao-bolsa vaga";
      vaga.textContent = "vaga livre";
      vaga.onclick = () => this.clicar("vaga", i);
      time.appendChild(vaga);
    }
    let dica = "Escolha uma criatura da bolsa ou do time.";
    if (this.sel?.lado === "bolsa") {
      dica = "Agora escolha quem do time vai trocar de lugar com ela" + (e.time.length < 6 ? ", ou uma vaga livre." : ".");
      if (e.time.length < 6) acoes.appendChild(this.botao("Levar para o time", { bolsa: this.sel.i }));
    } else if (this.sel?.lado === "time") {
      dica = e.caixa.length ? "Agora escolha quem da bolsa vai trocar de lugar com ela." : "";
      if (e.time.length > 1) acoes.appendChild(this.botao("Guardar na bolsa", { guardar: this.sel.i }));
      else dica = "Ela é a única do time: precisa ficar com você.";
    }
    $("bolsa-dica").textContent = dica;
    $("bolsa-conta").textContent = `${e.caixa.length} na bolsa · ${e.time.length}/6 no time`;
  }

  botao(texto, corpo) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.onclick = () => this.enviar(corpo);
    return b;
  }

  clicar(lado, i) {
    const s = this.sel;
    if (lado === "vaga") { if (s?.lado === "bolsa") this.enviar({ bolsa: s.i }); return; }
    if (s && s.lado !== lado) { // um de cada lado: troca
      const bolsa = lado === "bolsa" ? i : s.i, time = lado === "time" ? i : s.i;
      return this.enviar({ bolsa, time });
    }
    this.sel = s && s.lado === lado && s.i === i ? null : { lado, i };
    this.montar();
  }

  async enviar(corpo) {
    if (this.enviando) return;
    this.enviando = true;
    try {
      const vao = [[$("bolsa-lista"), corpo.bolsa], [$("bolsa-time"), corpo.time ?? corpo.guardar]].map(([l, i]) => l.children[i]);
      this.som?.tocar("fendaTroca", 1);
      vao.forEach((b) => b?.classList.add("sugado")); // some na luz antes de aparecer do outro lado
      await new Promise((ok) => setTimeout(ok, 260));
      const r = await this.api.bolsa(corpo);
      this.sel = null;
      this.aoMudar(r.estado);
      this.estado = r.estado;
      this.montar();
      const t = $("bolsa-time").children, l = $("bolsa-lista").children;
      if (corpo.guardar !== undefined) l[r.estado.caixa.length - 1]?.classList.add("chega");
      else { t[corpo.time ?? r.estado.time.length - 1]?.classList.add("chega"); if (corpo.time !== undefined) l[corpo.bolsa]?.classList.add("chega"); }
      if (r.eventos?.length) this.avisar(r.eventos.join(" "));
    } catch (err) {
      this.montar();
      this.avisar(err.message);
    } finally {
      this.enviando = false;
    }
  }
}
