// Bolsa Dimensional (Beta 1.0 Parte 3): onde ficam as criaturas que não cabem no time.
//
// Tecla B (ou o botão B no celular): uma rachadura prateada corre pela tela, se abre numa
// fenda com um espaço cinza-prateado girando lá dentro, e as criaturas guardadas aparecem.
// Dá para trocar uma criatura da bolsa por uma do time, levar uma para o time (se tiver vaga)
// ou guardar uma do time na bolsa. Fechar faz a fenda se fechar de novo.

const $ = (id) => document.getElementById(id);
const W = 960, H = 720;
const DUR_RACHA = 0.38, DUR_ABRE = 0.5, DUR_FECHA = 0.32;

function gerador(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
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
    this.criarRachadura();
    this.el.classList.remove("oculto");
    $("bolsa-conteudo").classList.add("oculto");
    $("bolsa-conteudo").classList.remove("aparece");
    this.fase = "abrindo";
    this.t0 = performance.now();
    this.som?.tocar("fenda", 0.9);
    this.montar();
    cancelAnimationFrame(this.raf);
    const passo = (agora) => { this.desenhar(agora); if (this.fase !== "fechada") this.raf = requestAnimationFrame(passo); };
    this.raf = requestAnimationFrame(passo);
  }

  fechar() {
    if (!this.aberta || this.fase === "fechando") return;
    this.fase = "fechando";
    this.t0 = performance.now();
    $("bolsa-conteudo").classList.add("oculto");
    this.som?.tocar("fendaFecha", 0.8);
  }

  // A rachadura: uma linha em zigue-zague atravessando a tela na diagonal, com galhinhos
  criarRachadura() {
    const r = gerador(Math.floor(Math.random() * 1e9));
    const x0 = 110, y0 = 250 + r() * 60, x1 = 850, y1 = 410 + r() * 60, n = 22;
    const nx = -(y1 - y0), ny = x1 - x0, len = Math.hypot(nx, ny);
    this.pontos = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, desvio = i === 0 || i === n ? 0 : (r() - 0.5) * 46;
      this.pontos.push({ x: x0 + (x1 - x0) * t + (nx / len) * desvio, y: y0 + (y1 - y0) * t + (ny / len) * desvio, t });
    }
    this.galhos = [];
    for (let k = 0; k < 7; k++) {
      const i = 2 + Math.floor(r() * (n - 4)), p = this.pontos[i];
      const ang = Math.atan2(y1 - y0, x1 - x0) + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.8);
      const seg = [{ x: p.x, y: p.y }];
      let a = ang, x = p.x, y = p.y;
      for (let j = 0; j < 4; j++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * (12 + r() * 14); y += Math.sin(a) * (12 + r() * 14); seg.push({ x, y }); }
      this.galhos.push({ t: p.t, seg });
    }
    this.cx = (x0 + x1) / 2; this.cy = (y0 + y1) / 2;
    this.brilhos = Array.from({ length: 60 }, () => ({ a: r() * 6.28, d: 20 + r() * 330, v: 0.2 + r() * 0.6, s: r() }));
  }

  // ---------- Desenho da fenda ----------
  desenhar(agora) {
    const ctx = this.ctx, t = (agora - this.t0) / 1000, tempo = agora / 1000;
    ctx.clearRect(0, 0, W, H);
    let racha = 1, abre = 1;
    if (this.fase === "abrindo") {
      racha = Math.min(1, t / DUR_RACHA);
      abre = Math.max(0, Math.min(1, (t - DUR_RACHA) / DUR_ABRE));
      if (abre >= 1) {
        this.fase = "aberta";
        $("bolsa-conteudo").classList.remove("oculto");
        $("bolsa-conteudo").classList.add("aparece");
      }
    } else if (this.fase === "fechando") {
      abre = Math.max(0, 1 - t / DUR_FECHA);
      racha = abre > 0 ? 1 : Math.max(0, 1 - (t - DUR_FECHA) / 0.15);
      if (t > DUR_FECHA + 0.15) {
        this.fase = "fechada";
        this.aberta = false;
        this.el.classList.add("oculto");
        return;
      }
    }
    const ease = (v) => 1 - (1 - v) ** 3;
    // a tela escurece um pouco
    ctx.fillStyle = `rgba(8,8,14,${(0.25 + 0.4 * ease(abre)) * Math.min(1, racha * 2)})`;
    ctx.fillRect(0, 0, W, H);

    const a = ease(abre);
    if (a > 0) this.desenharFenda(a, tempo);
    if (racha > 0) this.desenharRacha(racha, a, tempo);
  }

  // A fenda aberta: as duas bordas da rachadura se afastam (mais no meio que nas pontas)
  borda(a, lado) {
    const alt = 300 * a; // meia-altura máxima no meio
    return this.pontos.map((p, i) => {
      const forma = Math.sin(Math.PI * p.t) ** 0.8;
      const serra = i % 2 ? 6 : -4; // borda quebrada, como vidro
      return { x: p.x + (lado < 0 ? -1 : 1) * a * 40 * forma * (p.t - 0.5), y: p.y + lado * (alt * forma + serra * a * forma) };
    });
  }

  desenharFenda(a, tempo) {
    const ctx = this.ctx, cima = this.borda(a, -1), baixo = this.borda(a, 1);
    ctx.save();
    ctx.beginPath();
    cima.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    for (let i = baixo.length - 1; i >= 0; i--) ctx.lineTo(baixo[i].x, baixo[i].y);
    ctx.closePath();
    ctx.clip();
    // espaço cinza-prateado lá dentro, girando devagar
    const g = ctx.createRadialGradient(this.cx, this.cy, 10, this.cx, this.cy, 420);
    g.addColorStop(0, "#e8ecf2"); g.addColorStop(0.35, "#a8b0bc"); g.addColorStop(0.75, "#6e7684"); g.addColorStop(1, "#3e4450");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 3;
    for (let k = 0; k < 16; k++) { // faixas em espiral
      const r = 30 + k * 26, giro = tempo * (0.25 + (k % 3) * 0.08) * (k % 2 ? 1 : -1) + k;
      ctx.strokeStyle = `rgba(${k % 2 ? "255,255,255" : "70,78,92"},${0.18 - k * 0.006})`;
      ctx.beginPath();
      ctx.ellipse(this.cx, this.cy, r * 1.35, r * 0.8, -0.2, giro, giro + 2.2);
      ctx.stroke();
    }
    for (const b of this.brilhos) { // pontinhos prateados indo para o centro
      const d = (b.d - tempo * 40 * b.v) % 330, dd = d < 0 ? d + 330 : d;
      const ang = b.a + tempo * 0.3 * b.v;
      ctx.fillStyle = `rgba(255,255,255,${(0.3 + 0.5 * b.s) * Math.min(1, dd / 60)})`;
      const s = 2 + Math.round(b.s * 2);
      ctx.fillRect(Math.round(this.cx + Math.cos(ang) * dd * 1.3), Math.round(this.cy + Math.sin(ang) * dd * 0.75), s, s);
    }
    ctx.restore();
    // bordas brilhando
    for (const borda of [cima, baixo]) {
      for (const [larg, cor] of [[10, "rgba(200,210,225,.25)"], [5, "#c8d0dc"], [2, "#ffffff"]]) {
        ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineJoin = "miter";
        ctx.beginPath();
        borda.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
    }
  }

  // A rachadura prateada correndo do meio para as pontas
  desenharRacha(r, a, tempo) {
    const ctx = this.ctx;
    const vis = (t) => Math.abs(t - 0.5) <= r * 0.5 + 0.001;
    const traco = (lista, larg, cor) => {
      ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineJoin = "miter";
      ctx.beginPath();
      let ok = false;
      for (const p of lista) {
        if (p.t !== undefined && !vis(p.t)) { ok = false; continue; }
        if (!ok) { ctx.moveTo(p.x, p.y); ok = true; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    };
    if (a < 1) { // enquanto não está toda aberta, a rachadura aparece por cima
      const k = 1 - a;
      traco(this.pontos, 9, `rgba(90,98,112,${0.6 * k})`);
      traco(this.pontos, 5, `rgba(200,208,220,${k})`);
      traco(this.pontos, 2, `rgba(255,255,255,${k})`);
      for (const gl of this.galhos) {
        if (!vis(gl.t)) continue;
        ctx.strokeStyle = `rgba(220,226,236,${0.85 * k})`; ctx.lineWidth = 2;
        ctx.beginPath();
        gl.seg.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
    }
    if (r < 1) { // faíscas nas pontas que ainda estão correndo
      for (const lado of [-1, 1]) {
        const t = 0.5 + lado * r * 0.5, i = Math.max(0, Math.min(this.pontos.length - 1, Math.round(t * (this.pontos.length - 1))));
        const p = this.pontos[i];
        for (let k = 0; k < 5; k++) {
          ctx.fillStyle = k % 2 ? "#ffffff" : "#c8d0dc";
          ctx.fillRect(p.x + Math.sin(tempo * 40 + k * 2) * 8, p.y + Math.cos(tempo * 37 + k * 3) * 8, 3, 3);
        }
      }
    }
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
    b.innerHTML = `<canvas width="48" height="48"></canvas><span><b>${c.nome}</b><br>Nv ${c.nivel} ${this.tipoTag(c.tipo)}
      <span class="barra"><span class="hp${pct < 20 ? " baixo" : pct < 50 ? " medio" : ""}" style="width:${pct}%"></span></span></span>`;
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
    try {
      const r = await this.api.bolsa(corpo);
      this.sel = null;
      this.aoMudar(r.estado);
      this.estado = r.estado;
      this.montar();
      this.som?.tocar("fendaTroca", 0.7);
      if (r.eventos?.length) this.avisar(r.eventos.join(" "));
    } catch (err) {
      this.avisar(err.message);
    }
  }
}
