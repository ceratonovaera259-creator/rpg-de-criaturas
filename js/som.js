// Sons do mundo, sintetizados na hora com Web Audio (não precisa de arquivo de áudio).
//
// - Camadas contínuas por ambiente (vento no campo, folhas na floresta, vento de areia,
//   nevasca, ronco do vulcão, água), que sobem e descem conforme o jogador anda.
// - Sons soltos de cada lugar (passarinhos, cuco, pica-pau, falcão, gelo estalando,
//   lava borbulhando...) e dos bichos que aparecem no mapa, com volume e lado (esquerda/direita)
//   de acordo com onde eles estão.
// - Passos diferentes para cada terreno.
//
// O navegador só deixa tocar som depois que o jogador aperta alguma tecla ou clica.

const NIVEL_CAMADA = { campo: 0.11, floresta: 0.08, deserto: 0.13, gelo: 0.3, vulcao: 0.5, agua: 0.22, espiritual: 0.09, demoniaco: 0.55,
  selva: 0.2, tempestade: 0.32, pedra: 0.1, fogo: 0.5, tormenta: 0.45 };

const EVENTOS = [ // [som, ambiente, vezes por segundo quando o ambiente está 100%]
  ["passarinho", "campo", 0.12],
  ["passarinho", "floresta", 0.07],
  ["cuco", "floresta", 0.03],
  ["picapau", "floresta", 0.025],
  ["coruja", "floresta", 0.015],
  ["falcao", "deserto", 0.025],
  ["chocalho", "deserto", 0.015],
  ["gelo", "gelo", 0.04],
  ["borbulha", "vulcao", 0.7],
  ["estalo", "vulcao", 0.45],
  ["marola", "agua", 0.25],
  ["estalo", "demoniaco", 0.9],
  ["borbulha", "demoniaco", 0.3],
  ["rosnado", "demoniaco", 0.04],
  ["sino", "espiritual", 0.07],
  ["papagaio", "selva", 0.06],
  ["passarinho", "selva", 0.18],
  ["cristal", "pedra", 0.06],
  ["estalo", "fogo", 1.4],
  ["borbulha", "fogo", 0.25],
  ["sussurro", "espiritual", 0.03],
];

// Cada som é marcado um tiquinho à frente. Marcado para "agora", o Firefox já tinha passado do ponto quando ia tocar
// e engolia o começo: passos e estalos saíam cortados ou mudos.
const FOLGA = 0.05;

const rnd = (a, b) => a + Math.random() * (b - a);

export class Som {
  constructor() {
    this.ctx = null;
    this.mudo = localStorage.getItem("rpg-mudo") === "1";
    this.vol = { geral: 1, natureza: 1, efeitos: 1 }; // escolhidos nas configurações (0 a 1)
    try { Object.assign(this.vol, JSON.parse(localStorage.getItem("rpg-volumes"))); } catch {}
    this.abafado = false;
    this.relogio = 0;
  }

  // Chamado no primeiro toque de tecla/clique
  iniciar() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC({ latencyHint: 0.06 })); // folga de 60 ms: o som não picota quando o processador está ocupado
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.mestre = ctx.createGain();
    this.mestre.gain.value = this.mudo ? 0 : 0.8 * this.vol.geral;
    this.mestre.connect(comp);
    this.amb = ctx.createGain();
    this.amb.gain.value = this.vol.natureza;
    this.amb.connect(this.mestre);
    this.efeitos = ctx.createGain();
    this.efeitos.gain.value = this.vol.efeitos;
    this.efeitos.connect(this.mestre);
    this.branco = this.criarRuido(false);
    this.marrom = this.criarRuido(true);
    this.camadas = this.criarCamadas();
  }

  alternarMudo() {
    this.mudo = !this.mudo;
    localStorage.setItem("rpg-mudo", this.mudo ? "1" : "0");
    if (this.ctx) this.mestre.gain.setTargetAtTime(this.mudo ? 0 : 0.8 * this.vol.geral, this.ctx.currentTime, 0.1);
    return this.mudo;
  }

  volume(nome, v) { // "geral", "natureza" ou "efeitos"
    this.vol[nome] = v;
    localStorage.setItem("rpg-volumes", JSON.stringify(this.vol));
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (nome === "geral") this.mestre.gain.setTargetAtTime(this.mudo ? 0 : 0.8 * v, t, 0.05);
    else this.nivelar(0.05);
  }
  nivelar(tempo) {
    const t = this.ctx.currentTime;
    this.amb.gain.setTargetAtTime(this.vol.natureza * (this.abafado ? 0.2 : 1), t, tempo);
    this.efeitos.gain.setTargetAtTime(this.vol.efeitos * (this.abafado ? 0.15 : 1), t, tempo);
  }

  abafar(sim) { // durante a batalha o mundo fica baixinho
    if (!this.ctx || sim === this.abafado) return;
    this.abafado = sim;
    this.nivelar(0.4);
  }

  // Eco de lugar enorme (a bolsa por dentro): devolve um destino que toca o som seco e o eco dele
  eco(destino, quanto) {
    const ctx = this.ctx;
    if (!this.impulso) {
      const n = Math.floor(ctx.sampleRate * 2.2);
      this.impulso = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = this.impulso.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    }
    const e = ctx.createGain(), c = ctx.createConvolver(), g = ctx.createGain();
    c.buffer = this.impulso; g.gain.value = quanto;
    e.connect(destino); e.connect(c); c.connect(g); g.connect(destino);
    return e;
  }

  // O som de dentro da bolsa enquanto ela está aberta: um coro grave e prateado, bem baixinho
  bolsaAmbiente(ligar) {
    if (this.dentro) {
      const { g, fontes } = this.dentro, t = this.ctx.currentTime;
      g.gain.setTargetAtTime(0, t, 0.15);
      fontes.forEach((o) => o.stop(t + 1));
      this.dentro = null;
    }
    if (!ligar || !this.ctx || this.ctx.state !== "running") return;
    const ctx = this.ctx, t = ctx.currentTime, g = ctx.createGain(), f = this.filtro("lowpass", 900, 0.6), fontes = [];
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(0.05, t + 0.7, 0.6);
    f.connect(g); g.connect(this.mestre);
    [73.4, 110, 146.8, 220.6, 293.1, 440.9].forEach((freq, i) => {
      const o = ctx.createOscillator(), v = ctx.createGain(), lfo = ctx.createOscillator(), p = ctx.createGain();
      o.type = i < 2 ? "triangle" : "sine"; o.frequency.value = freq; v.gain.value = 0.3 / (1 + i * 0.35);
      lfo.frequency.value = 0.07 + i * 0.043; p.gain.value = v.gain.value * 0.6;
      lfo.connect(p); p.connect(v.gain); o.connect(v); v.connect(f); o.start(t); lfo.start(t);
      fontes.push(o, lfo);
    });
    const ar = this.fonte(this.branco), fa = this.filtro("bandpass", 1700, 0.8), ga = ctx.createGain();
    ga.gain.value = 0.05; ar.connect(fa); fa.connect(ga); ga.connect(g); fontes.push(ar);
    this.dentro = { g, fontes };
  }

  // ---------- Peças básicas ----------
  criarRuido(marrom) {
    const ctx = this.ctx, n = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0), sobra = marrom ? Math.floor(ctx.sampleRate * 0.1) : 0;
    let ultimo = 0, antes = null;
    for (let i = -sobra; i < n; i++) {
      const b = Math.random() * 2 - 1;
      if (marrom) ultimo = (ultimo + 0.02 * b) / 1.02;
      const v = marrom ? ultimo * 3.5 : b;
      if (i >= 0) d[i] = v; else d[n + i] = v; // guarda o que vem antes do começo...
      if (i >= n - sobra) { // ...e o fim vai virando ele aos poucos: repete sem estalo na emenda
        const k = (i - (n - sobra)) / sobra;
        d[i] = v * Math.cos(k * Math.PI / 2) + antes[i - (n - sobra)] * Math.sin(k * Math.PI / 2);
      } else if (i === -1) antes = d.slice(n - sobra);
    }
    return buf;
  }

  fonte(buf, inicio = 0) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start(this.ctx.currentTime + inicio, Math.random() * 2.5);
    return s;
  }

  filtro(tipo, freq, q = 1) {
    const f = this.ctx.createBiquadFilter();
    f.type = tipo; f.frequency.value = freq; f.Q.value = q;
    return f;
  }

  lfo(freq, quanto, param) { // oscilação lenta em algum parâmetro (vento indo e vindo)
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = freq; g.gain.value = quanto;
    o.connect(g); g.connect(param); o.start();
    return o;
  }

  cadeia(...nos) {
    for (let i = 0; i < nos.length - 1; i++) nos[i].connect(nos[i + 1]);
    return nos[nos.length - 1];
  }

  ganho(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  // ---------- Camadas de ambiente ----------
  criarCamadas() {
    const c = {};
    const nova = (nome) => {
      const g = this.ganho(0);
      g.connect(this.amb);
      c[nome] = g;
      return g;
    };
    // Campo: brisa grave que vai e vem
    {
      const mod = this.ganho(0.55);
      this.lfo(0.07, 0.4, mod.gain);
      this.cadeia(this.fonte(this.branco), this.filtro("bandpass", 380, 0.6), mod, nova("campo"));
    }
    // Floresta: folhas farfalhando
    {
      const mod = this.ganho(0.5);
      this.lfo(0.19, 0.42, mod.gain);
      this.cadeia(this.fonte(this.branco), this.filtro("highpass", 1100), this.filtro("lowpass", 3800), mod, nova("floresta"));
    }
    // Deserto: vento oco que muda de tom
    {
      const bp = this.filtro("bandpass", 650, 2);
      this.lfo(0.05, 280, bp.frequency);
      const mod = this.ganho(0.6);
      this.lfo(0.11, 0.4, mod.gain);
      this.cadeia(this.fonte(this.branco), bp, mod, nova("deserto"));
    }
    // Gelo: nevasca uivando + chiado fino
    {
      const saida = nova("gelo");
      const bp1 = this.filtro("bandpass", 760, 9), bp2 = this.filtro("bandpass", 1250, 7);
      this.lfo(0.08, 330, bp1.frequency);
      this.lfo(0.13, 260, bp2.frequency);
      const mod = this.ganho(0.6);
      this.lfo(0.06, 0.45, mod.gain);
      this.cadeia(this.fonte(this.branco), bp1, mod);
      this.cadeia(this.fonte(this.branco), bp2, this.ganho(0.7), mod);
      mod.connect(saida);
      this.cadeia(this.fonte(this.branco), this.filtro("highpass", 5500), this.ganho(0.06), saida);
    }
    // Vulcão: ronco grave da terra
    {
      const mod = this.ganho(0.7);
      this.lfo(0.045, 0.3, mod.gain);
      this.cadeia(this.fonte(this.marrom), this.filtro("lowpass", 150), mod, nova("vulcao"));
    }
    // Terras Demoníacas: ronco grave e um chiado de fogo
    {
      const saida = nova("demoniaco");
      const mod = this.ganho(0.6);
      this.lfo(0.03, 0.35, mod.gain);
      this.cadeia(this.fonte(this.marrom), this.filtro("lowpass", 110), mod, saida);
      this.cadeia(this.fonte(this.branco), this.filtro("bandpass", 1800, 0.7), this.ganho(0.05), saida);
    }
    // Floresta Espiritual: acorde suave que vai e vem
    {
      const saida = nova("espiritual");
      for (const [f, v] of [[220, 0.05], [329.6, 0.035], [440, 0.025], [659.3, 0.012]]) {
        const o = this.ctx.createOscillator(), g = this.ganho(v);
        o.type = "sine"; o.frequency.value = f;
        this.lfo(0.05 + f / 20000, v * 0.8, g.gain);
        o.connect(g); g.connect(saida); o.start();
      }
    }
    // Selva das Cachoeiras: o ronco das quedas d'água ao longe
    this.cadeia(this.fonte(this.branco), this.filtro("lowpass", 900), this.ganho(0.5), nova("selva"));
    // Planalto das Tempestades: vento forte indo e vindo
    {
      const mod = this.ganho(0.6);
      this.lfo(0.09, 0.45, mod.gain);
      this.cadeia(this.fonte(this.branco), this.filtro("bandpass", 520, 0.8), mod, nova("tempestade"));
    }
    // Rochedos de Cristal: vento oco entre as pedras
    this.cadeia(this.fonte(this.branco), this.filtro("bandpass", 300, 6), this.ganho(0.7), nova("pedra"));
    // Campos de Chamas: rugido do fogo
    {
      const mod = this.ganho(0.6);
      this.lfo(0.13, 0.3, mod.gain);
      this.cadeia(this.fonte(this.marrom), this.filtro("bandpass", 260, 0.7), mod, nova("fogo"));
    }
    // Tempestade de areia (Parte 13): rajadas fortes e o chiado da areia batendo
    {
      const saida = nova("tormenta");
      const mod = this.ganho(0.6);
      this.lfo(0.23, 0.4, mod.gain);
      const bp = this.filtro("bandpass", 480, 1.2);
      this.lfo(0.07, 200, bp.frequency);
      this.cadeia(this.fonte(this.branco), bp, mod, saida);
      this.cadeia(this.fonte(this.branco), this.filtro("highpass", 3200), this.ganho(0.18), saida);
    }
    // Água: ondinhas batendo na margem
    {
      const mod = this.ganho(0.5);
      this.lfo(0.21, 0.45, mod.gain);
      this.cadeia(this.fonte(this.marrom), this.filtro("lowpass", 750), mod, nova("agua"));
    }
    return c;
  }

  // Chamado a cada quadro com o peso de cada ambiente em volta do jogador (0 a 1)
  ambiente(pesos, dt) {
    if (!this.ctx || this.ctx.state !== "running") return;
    this.relogio -= dt;
    if (this.relogio <= 0) {
      this.relogio = 0.25;
      const t = this.ctx.currentTime;
      for (const [nome, g] of Object.entries(this.camadas)) {
        const alvo = NIVEL_CAMADA[nome] * (pesos[nome] || 0);
        g.gain.setTargetAtTime(alvo, t, 0.6);
        // a camada de uma região longe daqui é desligada depois de sumir: muda, ela ainda gastava processador
        if (alvo > 0.0005) { g.quieta = 0; if (g.solta) { g.connect(this.amb); g.solta = false; } }
        else if (!g.solta && (g.quieta = (g.quieta || 0) + 1) > 20) { g.disconnect(); g.solta = true; }
      }
    }
    if (this.abafado || this.mudo) return;
    for (const [som, amb, taxa] of EVENTOS) {
      const p = pesos[amb] || 0;
      if (p > 0.05 && Math.random() < taxa * p * dt) this.tocar(som, rnd(0.4, 1) * Math.min(1, p * 1.3), rnd(-0.8, 0.8));
    }
  }

  // ---------- Sons soltos ----------
  saida(vol, pan, menu = false) {
    const g = this.ganho(vol);
    if (menu) { g.connect(this.mestre); return g; } // bolsa, diário e ficha não ficam abafados com o mundo
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p); p.connect(this.efeitos);
    } else g.connect(this.efeitos);
    return g;
  }

  // Um tom com envelope (ataque rápido, decaimento) e deslize de frequência
  tom(destino, { tipo = "sine", f0, f1 = f0, em = 0, dur, vol = 1, ataque = 0.01, filtro }) {
    const ctx = this.ctx, t = ctx.currentTime + FOLGA + em;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (filtro) { o.connect(filtro); filtro.connect(g); } else o.connect(g);
    g.connect(destino);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  // Um "chiado" curto (passos, respingos, estalos)
  rajada(destino, { em = 0, dur, vol = 1, tipo = "bandpass", f = 1000, q = 1, ataque = 0.004, marrom = false }) {
    const ctx = this.ctx, t = ctx.currentTime + FOLGA + em;
    const s = ctx.createBufferSource();
    s.buffer = marrom ? this.marrom : this.branco;
    s.loop = true; // começa num ponto sorteado: sem repetir, os sons longos acabavam no meio
    const fil = this.filtro(tipo, f, q), g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fil); fil.connect(g); g.connect(destino);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }

  tocar(nome, vol = 1, pan = 0, extra) {
    if (!this.ctx || this.ctx.state !== "running" || this.mudo) return;
    const fn = SONS[nome];
    if (fn) fn.call(this, this.saida(vol, pan, MENUS.has(nome)), extra);
  }

  passo(terreno) {
    if (!this.ctx || this.ctx.state !== "running" || this.mudo) return;
    const fn = PASSOS[terreno];
    if (fn) fn.call(this, this.saida(1, rnd(-0.1, 0.1)));
  }
}

const MENUS = new Set(["fenda", "fendaFecha", "fendaTroca", "pagina", "livro", "escrever", "ficha", "fala"]);

// Cada som recebe o "destino" (já com volume e lado) e monta os osciladores/ruídos.
const SONS = {
  passarinho(s) {
    const base = rnd(2600, 4200), n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const f = base * rnd(0.9, 1.15);
      this.tom(s, { f0: f, f1: f * rnd(1.2, 1.45), em: i * rnd(0.09, 0.13), dur: 0.07, vol: 0.1 });
    }
  },
  cuco(s) {
    this.tom(s, { tipo: "triangle", f0: 760, f1: 740, dur: 0.24, vol: 0.12, ataque: 0.03 });
    this.tom(s, { tipo: "triangle", f0: 610, f1: 590, em: 0.32, dur: 0.34, vol: 0.12, ataque: 0.03 });
  },
  picapau(s) {
    const n = 8 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) this.rajada(s, { em: i * 0.055, dur: 0.025, vol: 0.22, f: 1600, q: 3 });
  },
  coruja(s) {
    this.tom(s, { f0: 400, f1: 375, dur: 0.38, vol: 0.12, ataque: 0.06 });
    this.tom(s, { f0: 400, f1: 360, em: 0.55, dur: 0.55, vol: 0.12, ataque: 0.06 });
  },
  falcao(s) {
    const o = this.tom(s, { tipo: "sawtooth", f0: 2500, f1: 1300, dur: 0.75, vol: 0.05, ataque: 0.04, filtro: this.filtro("bandpass", 1900, 2) });
    this.lfo(28, 70, o.frequency).stop(this.ctx.currentTime + 0.9);
  },
  abutre(s) {
    this.tom(s, { tipo: "sawtooth", f0: 900, f1: 560, dur: 0.6, vol: 0.05, ataque: 0.05, filtro: this.filtro("bandpass", 1000, 4) });
  },
  chocalho(s) {
    for (let i = 0; i < 22; i++) this.rajada(s, { em: i * 0.036, dur: 0.02, vol: 0.06, tipo: "highpass", f: 4000 });
  },
  gelo(s) { // gelo estalando
    this.rajada(s, { dur: 0.04, vol: 0.12, tipo: "highpass", f: 2200 });
    this.tom(s, { f0: 110, f1: 45, dur: 0.3, vol: 0.12 });
  },
  borbulha(s) {
    const f = rnd(80, 200);
    this.tom(s, { f0: f, f1: f * 2.3, dur: rnd(0.06, 0.1), vol: 0.16, ataque: 0.005 });
  },
  estalo(s) {
    this.rajada(s, { dur: 0.012, vol: rnd(0.08, 0.2), tipo: "highpass", f: 3000 });
  },
  marola(s) {
    this.rajada(s, { dur: rnd(0.25, 0.45), vol: 0.07, f: rnd(700, 1100), q: 0.9, ataque: 0.06 });
  },
  splash(s) {
    this.rajada(s, { dur: 0.25, vol: 0.16, f: 1400, q: 0.8 });
    this.tom(s, { f0: 700, f1: 220, dur: 0.1, vol: 0.05 });
  },
  pato(s) {
    for (let i = 0; i < 2; i++) {
      this.tom(s, { tipo: "sawtooth", f0: 250, f1: 205, em: i * 0.18, dur: 0.13, vol: 0.12, filtro: this.filtro("bandpass", 1100, 5) });
    }
  },
  pinguim(s) {
    for (let i = 0; i < 2; i++) {
      this.tom(s, { tipo: "square", f0: 520, f1: 720, em: i * 0.22, dur: 0.16, vol: 0.05, filtro: this.filtro("bandpass", 1400, 3) });
    }
  },
  morcego(s) {
    for (let i = 0; i < 3; i++) this.tom(s, { f0: 7200, f1: 5600, em: i * 0.06, dur: 0.03, vol: 0.035, ataque: 0.003 });
  },
  urro(s) { // urro distante do Vulto dos Picos, com eco nas montanhas
    const ctx = this.ctx;
    const mix = this.ganho(1), eco = ctx.createDelay(1.5), volta = this.ganho(0.38), abafa = this.filtro("lowpass", 700);
    eco.delayTime.value = 0.55;
    mix.connect(s); mix.connect(eco); eco.connect(abafa); abafa.connect(volta); volta.connect(eco); volta.connect(s);
    const o = this.tom(mix, { tipo: "sawtooth", f0: 150, f1: 72, dur: 2.6, vol: 0.16, ataque: 0.5, filtro: this.filtro("bandpass", 420, 2.5) });
    this.lfo(5.5, 7, o.frequency).stop(ctx.currentTime + 2.8);
    this.tom(mix, { tipo: "sawtooth", f0: 228, f1: 110, dur: 2.2, vol: 0.06, ataque: 0.6, filtro: this.filtro("bandpass", 800, 4) });
    this.rajada(mix, { dur: 2.4, vol: 0.05, f: 380, q: 1.5, ataque: 0.5 });
  },
  criatura(s, tom = 500) { // chamadinho de uma criatura selvagem (cada espécie tem seu tom)
    this.tom(s, { tipo: "square", f0: tom, f1: tom * 1.35, dur: 0.09, vol: 0.035, filtro: this.filtro("lowpass", 2200) });
    this.tom(s, { tipo: "square", f0: tom * 1.2, f1: tom * 0.9, em: 0.12, dur: 0.12, vol: 0.03, filtro: this.filtro("lowpass", 2200) });
  },
  sibilo(s) { // cobra se escondendo
    this.rajada(s, { dur: 0.7, vol: 0.08, tipo: "highpass", f: 5200, ataque: 0.06 });
  },
  vapor(s) { // jato de vapor da fumarola
    this.rajada(s, { dur: 1.2, vol: 0.1, f: 2400, q: 0.6, ataque: 0.05 });
    this.rajada(s, { dur: 0.7, vol: 0.07, tipo: "lowpass", f: 450, marrom: true, ataque: 0.03 });
  },
  cervo(s) {
    this.tom(s, { tipo: "sawtooth", f0: 900, f1: 1450, dur: 0.5, vol: 0.035, ataque: 0.08, filtro: this.filtro("bandpass", 1300, 3) });
  },
  alce(s) {
    this.tom(s, { tipo: "sawtooth", f0: 170, f1: 115, dur: 1.0, vol: 0.08, ataque: 0.18, filtro: this.filtro("lowpass", 650) });
  },
  fenda(s) { // o vidro do espaço trinca, corre, e se abre com um baque grave e um coro prateado
    const e = this.eco(s, 0.5);
    this.tom(s, { tipo: "triangle", f0: 2100, f1: 900, dur: 0.08, vol: 0.12, ataque: 0.002 });
    for (let i = 0; i < 16; i++) { // estalos cada vez mais juntos
      const em = 0.02 + 0.5 * (1 - (1 - i / 16) ** 1.6);
      this.rajada(e, { em, dur: rnd(0.02, 0.06), vol: rnd(0.1, 0.26), tipo: "highpass", f: rnd(2200, 6000), ataque: 0.001 });
      if (i % 3 === 0) this.tom(e, { tipo: "triangle", f0: rnd(2600, 5200), f1: rnd(1800, 2600), em, dur: 0.12, vol: 0.03, ataque: 0.002 });
    }
    this.tom(s, { f0: 48, f1: 130, em: 0.1, dur: 0.46, vol: 0.2, ataque: 0.3 }); // sucção antes de abrir
    this.tom(s, { f0: 120, f1: 34, em: 0.55, dur: 0.9, vol: 0.42, ataque: 0.008 }); // baque
    this.rajada(s, { em: 0.55, dur: 0.7, vol: 0.32, tipo: "lowpass", f: 420, marrom: true, ataque: 0.01 });
    this.rajada(e, { em: 0.55, dur: 0.4, vol: 0.2, tipo: "highpass", f: 3200, ataque: 0.004 });
    for (let i = 0; i < 12; i++) this.tom(e, { tipo: "triangle", f0: rnd(2400, 6200), em: 0.6 + i * rnd(0.03, 0.07), dur: rnd(0.15, 0.4), vol: 0.022, ataque: 0.002 }); // cacos caindo
    [294, 440, 587, 740, 880].forEach((f, i) => this.tom(e, { f0: f * 0.98, f1: f, em: 0.62 + i * 0.05, dur: 1.6, vol: 0.035, ataque: 0.35 }));
  },
  fendaFecha(s) { // tudo é puxado de volta e o vidro se cola
    const e = this.eco(s, 0.4);
    this.rajada(s, { dur: 0.52, vol: 0.2, tipo: "bandpass", f: 900, q: 0.8, ataque: 0.42 });
    this.tom(s, { f0: 90, f1: 260, dur: 0.5, vol: 0.18, ataque: 0.4 });
    [880, 587, 440, 294].forEach((f, i) => this.tom(e, { f0: f, f1: f * 0.8, em: i * 0.09, dur: 0.4, vol: 0.035, ataque: 0.03 }));
    this.tom(s, { f0: 150, f1: 45, em: 0.5, dur: 0.3, vol: 0.35, ataque: 0.004 });
    for (let i = 0; i < 5; i++) this.rajada(e, { em: 0.49 + i * 0.025, dur: 0.03, vol: 0.16, tipo: "highpass", f: 3000 + i * 700, ataque: 0.001 });
  },
  foto(s) { // obturador da câmera: clique-clac e o "vuuu" do flash carregando
    this.rajada(s, { dur: 0.025, vol: 0.35, tipo: "highpass", f: 2200 });
    this.rajada(s, { em: 0.07, dur: 0.03, vol: 0.25, tipo: "bandpass", f: 1400, q: 2 });
    this.tom(s, { f0: 900, f1: 2600, em: 0.12, dur: 0.5, vol: 0.025, ataque: 0.1 });
  },
  fala(s) { // "blip" de cada fala dos moradores
    this.tom(s, { tipo: "square", f0: 520, f1: 600, dur: 0.06, vol: 0.04 });
  },
  missao(s) { // missão nova ou concluída: arpejo curtinho
    [523, 659, 784, 1047].forEach((f, i) => this.tom(s, { tipo: "triangle", f0: f, em: i * 0.09, dur: 0.22, vol: 0.09 }));
  },
  fendaTroca(s) { // criatura atravessando a fenda: sopro que passa e um sininho na chegada
    const e = this.eco(s, 0.45);
    this.rajada(s, { dur: 0.32, vol: 0.14, tipo: "bandpass", f: 1500, q: 1.2, ataque: 0.16 });
    this.tom(e, { f0: 420, f1: 1250, dur: 0.3, vol: 0.06, ataque: 0.05 });
    [1175, 1760].forEach((f, i) => this.tom(e, { tipo: "triangle", f0: f, em: 0.28 + i * 0.08, dur: 0.45, vol: 0.05, ataque: 0.004 }));
  },
  pagina(s) { // folha virando
    this.rajada(s, { dur: 0.3, vol: 0.16, tipo: "bandpass", f: 2600, q: 0.7, ataque: 0.13 });
    this.rajada(s, { em: 0.2, dur: 0.12, vol: 0.13, tipo: "highpass", f: 3400, ataque: 0.02 });
    this.rajada(s, { em: 0.33, dur: 0.06, vol: 0.12, tipo: "lowpass", f: 700, ataque: 0.004 });
  },
  livro(s) { // a capa de couro abrindo
    this.tom(s, { f0: 140, f1: 70, dur: 0.14, vol: 0.18, ataque: 0.004 });
    this.rajada(s, { dur: 0.09, vol: 0.2, tipo: "lowpass", f: 600, marrom: true });
    this.rajada(s, { em: 0.12, dur: 0.34, vol: 0.14, tipo: "bandpass", f: 2300, q: 0.7, ataque: 0.15 });
  },
  escrever(s) { // pena riscando o papel
    for (let i = 0; i < 6; i++) this.rajada(s, { em: i * 0.07, dur: rnd(0.04, 0.07), vol: 0.1, tipo: "bandpass", f: rnd(3200, 4800), q: 2.5, ataque: 0.015 });
  },
  ficha(s) { // a ficha da criatura entrando
    this.rajada(s, { dur: 0.16, vol: 0.09, tipo: "bandpass", f: 1800, q: 0.9, ataque: 0.07 });
    [660, 990].forEach((f, i) => this.tom(s, { tipo: "triangle", f0: f, em: 0.06 + i * 0.07, dur: 0.16, vol: 0.06 }));
  },
  trovao(s) { // estalo do raio e o ronco rolando depois
    this.rajada(s, { dur: 0.12, vol: 0.35, tipo: "highpass", f: 1800, ataque: 0.002 });
    this.rajada(s, { em: 0.05, dur: 2.4, vol: 0.4, tipo: "lowpass", f: 180, marrom: true, ataque: 0.08 });
    this.rajada(s, { em: 0.3, dur: 1.6, vol: 0.2, tipo: "lowpass", f: 120, marrom: true, ataque: 0.2 });
  },
  papagaio(s) {
    for (let i = 0; i < 3; i++) {
      const f = rnd(1400, 2200);
      this.tom(s, { tipo: "sawtooth", f0: f, f1: f * 0.7, em: i * 0.14, dur: 0.1, vol: 0.04, filtro: this.filtro("bandpass", 2400, 3) });
    }
  },
  cristal(s) { // cristal tilintando com o vento
    const f = rnd(2200, 3600);
    this.tom(s, { f0: f, dur: 1.2, vol: 0.025, ataque: 0.003 });
    this.tom(s, { f0: f * 1.5, em: 0.08, dur: 0.9, vol: 0.015, ataque: 0.003 });
  },
  uivo(s) { // lobo espiritual uivando longe
    const o = this.tom(s, { tipo: "sine", f0: 380, f1: 620, dur: 2.2, vol: 0.09, ataque: 0.6 });
    this.lfo(4.5, 9, o.frequency).stop(this.ctx.currentTime + 2.3);
    this.tom(s, { tipo: "triangle", f0: 760, f1: 1240, dur: 2, vol: 0.02, ataque: 0.7 });
  },
  rosnado(s) { // demônio rosnando
    this.tom(s, { tipo: "sawtooth", f0: 85, f1: 60, dur: 0.9, vol: 0.12, ataque: 0.15, filtro: this.filtro("lowpass", 420) });
    this.rajada(s, { dur: 0.8, vol: 0.05, tipo: "lowpass", f: 300, marrom: true, ataque: 0.1 });
  },
  rugido(s) { // dragão espiritual passando no céu
    this.tom(s, { tipo: "sawtooth", f0: 240, f1: 110, dur: 1.6, vol: 0.08, ataque: 0.25, filtro: this.filtro("bandpass", 600, 1.5) });
    this.rajada(s, { dur: 1.4, vol: 0.06, f: 900, q: 0.8, ataque: 0.3 });
  },
  sino(s) { // sininho etéreo
    const f = [880, 987.8, 1174.7, 1318.5][Math.floor(Math.random() * 4)];
    this.tom(s, { f0: f, dur: 1.6, vol: 0.035, ataque: 0.005 });
    this.tom(s, { f0: f * 2.01, dur: 0.9, vol: 0.012, ataque: 0.005 });
  },
  sussurro(s) {
    this.rajada(s, { dur: 1.5, vol: 0.04, f: rnd(900, 1500), q: 3, ataque: 0.5 });
  },
  esquilo(s) {
    for (let i = 0; i < 5; i++) this.tom(s, { tipo: "square", f0: 2600, f1: 2300, em: i * 0.05, dur: 0.025, vol: 0.025, ataque: 0.003 });
  },
};

const PASSOS = {
  grama(s) { this.rajada(s, { dur: 0.06, vol: 0.05, f: 2400, q: 0.9 }); },
  floresta(s) { this.rajada(s, { dur: 0.07, vol: 0.06, f: 1800, q: 0.8 }); },
  deserto(s) {
    this.rajada(s, { dur: 0.05, vol: 0.06, tipo: "lowpass", f: 2600 });
    this.rajada(s, { em: 0.03, dur: 0.05, vol: 0.04, tipo: "lowpass", f: 2600 });
  },
  gelo(s) {
    this.rajada(s, { dur: 0.09, vol: 0.08, f: 950, q: 0.7 });
    this.rajada(s, { em: 0.02, dur: 0.04, vol: 0.03, tipo: "highpass", f: 4000 });
  },
  caminho(s) { this.rajada(s, { dur: 0.05, vol: 0.06, tipo: "lowpass", f: 1300 }); },
  vulcao(s) { this.rajada(s, { dur: 0.06, vol: 0.06, tipo: "lowpass", f: 900 }); },
  selva(s) { this.rajada(s, { dur: 0.07, vol: 0.06, f: 1600, q: 0.8 }); },
  planalto(s) { this.rajada(s, { dur: 0.06, vol: 0.05, f: 2000, q: 0.9 }); },
  pedregoso(s) {
    this.rajada(s, { dur: 0.04, vol: 0.07, tipo: "highpass", f: 2200 });
    this.rajada(s, { em: 0.02, dur: 0.04, vol: 0.05, tipo: "lowpass", f: 1200 });
  },
  "chão de fogo"(s) { this.rajada(s, { dur: 0.06, vol: 0.06, tipo: "lowpass", f: 900 }); },
  dunas(s) { this.rajada(s, { dur: 0.08, vol: 0.06, tipo: "lowpass", f: 2200 }); },
  "chão espiritual"(s) { this.rajada(s, { dur: 0.07, vol: 0.05, f: 2600, q: 1 }); },
  "cinzas demoníacas"(s) { this.rajada(s, { dur: 0.06, vol: 0.06, tipo: "lowpass", f: 800 }); },
  desfiladeiro(s) { this.rajada(s, { dur: 0.05, vol: 0.07, tipo: "lowpass", f: 1500 }); },
  "trilha de fogo"(s) {
    this.rajada(s, { dur: 0.05, vol: 0.05, tipo: "lowpass", f: 900 });
    this.rajada(s, { dur: 0.02, vol: 0.05, tipo: "highpass", f: 3500 });
  },
  ponte(s) {
    this.tom(s, { f0: 170, f1: 90, dur: 0.09, vol: 0.14 });
    this.rajada(s, { dur: 0.03, vol: 0.04, f: 700 });
  },
};
