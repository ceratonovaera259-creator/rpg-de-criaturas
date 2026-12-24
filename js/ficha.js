// Ficha da criatura: abre ao clicar numa criatura do time, com o animal animado e tudo sobre ele.
import { spriteCriatura } from "./sprites.js";

const $ = (id) => document.getElementById(id);
const NOME_TIPO = { normal: "Normal", fogo: "Fogo", agua: "Água", planta: "Planta", eletrico: "Elétrico", terra: "Terra", gelo: "Gelo" };
const LUGAR = { grama: "campos", floresta: "Floresta Sombria", deserto: "deserto", dunas: "dunas", gelo: "neve dos Picos Gelados", vulcao: "Vulcão Rubro",
  selva: "Selva das Cachoeiras", planalto: "Planalto das Tempestades", pedregoso: "Rochedos de Cristal", "chão de fogo": "Trilhas Demoníacas" };
const NO_LUGAR = { vulcao: "no vulcão", gelo: "na neve", deserto: "no deserto" };
const ATRIBUTOS = [["hp_max", "Vida", "#4cd964"], ["ataque", "Ataque", "#ff7a4a"], ["defesa", "Defesa", "#6aa8ff"], ["velocidade", "Velocidade", "#ffd84a"]];
// partículas do elemento: [cores, para onde vão (vy), formato]
const CLIMA = {
  fogo: [["#ffd86a", "#ff8a2a", "#e8421c"], -46, "brasa"], agua: [["#dff4ff", "#8accff", "#4a9af0"], -30, "bolha"], planta: [["#b8e87a", "#7ac74c", "#4a9a3a"], 26, "folha"],
  eletrico: [["#fffbd0", "#ffe03a"], 0, "raio"], terra: [["#e8c890", "#b8873f"], -12, "po"], gelo: [["#ffffff", "#d0f0ff"], 24, "neve"], normal: [["#fff6dc", "#d8d0b8"], -10, "po"],
};

export class FichaCriatura {
  constructor({ D, som, tipoTag, aoLiderar }) {
    Object.assign(this, { D, som, tipoTag, aoLiderar });
    this.el = $("ficha"); this.cv = $("ficha-palco"); this.ctx = this.cv.getContext("2d");
    this.aberta = false;
    $("ficha-fechar").onclick = () => this.fechar();
    $("ficha-antes").onclick = () => this.mudar(-1);
    $("ficha-depois").onclick = () => this.mudar(1);
    $("ficha-lider").onclick = () => this.aoLiderar(this.i);
    this.cv.onclick = () => { this.pulo = performance.now(); this.som.tocar("fala", 1); };
  }

  abrir(time, i) {
    this.time = time;
    if (!this.aberta) {
      this.aberta = true;
      this.el.classList.remove("oculto");
      const passo = (t) => { if (!this.aberta) return; this.palco(t); requestAnimationFrame(passo); };
      requestAnimationFrame(passo);
    }
    this.mostrar(i, 0);
  }
  fechar() { this.aberta = false; this.el.classList.add("oculto"); }
  mudar(d) { if (this.time.length > 1) this.mostrar((this.i + d + this.time.length) % this.time.length, d); }

  mostrar(i, lado) {
    this.i = i;
    const { D } = this, c = (this.c = this.time[i]), info = D.criaturas[c.especie], ef = D.tipos.efetividade, cores = D.tipos.cores;
    this.entrou = performance.now(); this.lado = lado; this.pulo = 0;
    this.som.tocar("ficha", 0.8);
    this.el.style.setProperty("--cor", cores[c.tipo]);
    const forte = Object.keys(cores).filter((t) => (ef[c.tipo]?.[t] ?? 1) > 1), fraco = Object.keys(cores).filter((t) => (ef[t]?.[c.tipo] ?? 1) > 1);
    const resiste = Object.keys(cores).filter((t) => (ef[t]?.[c.tipo] ?? 1) < 1);
    const tags = (l) => l.map((t) => this.tipoTag(t)).join(" ") || "nenhum em especial";
    $("ficha-nome").textContent = c.nome;
    $("ficha-nivel").innerHTML = `Nível ${c.nivel} ${this.tipoTag(c.tipo)}${i === 0 ? ' <span class="lider">★ líder</span>' : ""}`;
    const pct = (100 * c.hp) / c.hp_max, xp = Math.min(100, (100 * (c.xp - c.xp_nivel)) / (c.xp_proximo - c.xp_nivel));
    $("ficha-barras").innerHTML = `<label>Vida <b>${c.hp}/${c.hp_max}</b></label><div class="barra"><div class="hp${pct < 20 ? " baixo" : pct < 50 ? " medio" : ""}" style="width:${pct}%"></div></div>
      <label>Experiência <b>${c.nivel >= 100 ? "nível máximo" : `faltam ${Math.max(0, c.xp_proximo - c.xp)}`}</b></label><div class="barra"><div class="xp-fill" style="width:${xp}%"></div></div>`;
    $("ficha-lider").classList.toggle("oculto", i === 0);
    for (const id of ["ficha-antes", "ficha-depois"]) $(id).classList.toggle("oculto", this.time.length < 2);

    const maior = Math.max(...ATRIBUTOS.map(([k]) => c[k])) * 1.1;
    const casas = Object.entries(D.mapa.encontros).filter(([, e]) => e.criaturas.some((x) => x.especie === c.especie)).map(([t]) => LUGAR[t] || t);
    if (info.so_missao) casas.push("tocas no deserto e nas dunas");
    const de = Object.keys(D.criaturas).find((k) => D.criaturas[k].evolucoes?.some((e) => e.para === c.especie));
    const evo = (info.evolucoes || []).map((e) => `<div class="evo"><canvas width="72" height="72" data-especie="${e.para}" class="${this.conhece(e.para) ? "" : "sombra"}"></canvas>
      <span><b>${this.conhece(e.para) ? D.criaturas[e.para].nome : "???"}</b><br>nível ${e.nivel}${e.terreno ? ` ${NO_LUGAR[e.terreno] || e.terreno}` : ""}</span></div>`).join("");
    const secoes = [
      `<p class="sobre">${D.diario.criaturas[c.especie] || ""}</p>`,
      `<h3>Atributos</h3>${ATRIBUTOS.map(([k, n, cor], q) => `<div class="atributo"><span>${n}</span><div class="trilho-atr"><i style="--v:${((100 * c[k]) / maior).toFixed(1)}%;--c:${cor};--q:${q}"></i></div><b>${c[k]}</b></div>`).join("")}`,
      `<h3>Golpes</h3><div class="golpes">${c.golpes.map((g) => `<div style="--c:${cores[g.tipo]}"><b>${g.nome}</b><small>${NOME_TIPO[g.tipo] || g.tipo} · força ${g.poder} · acerta ${g.precisao}%</small></div>`).join("")}</div>`,
      `<h3>Na batalha</h3><p class="linha-tipo">Forte contra: ${tags(forte)}</p><p class="linha-tipo">Cuidado com: ${tags(fraco)}</p><p class="linha-tipo">Resiste a: ${tags(resiste)}</p>`,
      `<h3>Evolução</h3>${de ? `<p>Veio de: <b>${D.criaturas[de].nome}</b></p>` : ""}${evo ? `<div class="evos">${evo}</div>` : `<p>${de ? "Já está na forma final." : "Não se conhece evolução."}</p>`}`,
      `<h3>Onde vive</h3><p>${casas.length ? `Solto na natureza: ${casas.join(", ")}.` : "Só aparece pela evolução. Não é visto solto na natureza."}</p>`,
    ];
    const info_ = $("ficha-info");
    info_.innerHTML = secoes.map((s, q) => `<section style="--q:${q}">${s}</section>`).join("");
    info_.scrollTop = 0;
    for (const cv of info_.querySelectorAll("canvas")) { const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(spriteCriatura(cv.dataset.especie, D.criaturas[cv.dataset.especie], 36, 0), 0, 0, 72, 72); }
    this.graos = Array.from({ length: 34 }, () => ({ x: Math.random() * 340, y: Math.random() * 330, v: 0.5 + Math.random(), f: Math.random() * 6.28, s: Math.random() }));
  }
  conhece(especie) { return this.conhecidas?.has(especie); }

  palco(agora) {
    const g = this.ctx, W = 340, H = 330, t = agora / 1000, c = this.c, cor = this.D.tipos.cores[c.tipo], [cores, vy, forma] = CLIMA[c.tipo] || CLIMA.normal;
    const ent = Math.max(0, Math.min(1, (agora - this.entrou) / 420)), e = 1 - (1 - ent) ** 3;
    g.clearRect(0, 0, W, H);
    let gr = g.createRadialGradient(W / 2, 170, 10, W / 2, 170, 230);
    gr.addColorStop(0, cor + "cc"); gr.addColorStop(0.55, cor + "44"); gr.addColorStop(1, cor + "00");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, 165); g.rotate(t * 0.12); // raios de luz girando atrás
    for (let k = 0; k < 10; k++) { g.rotate(Math.PI / 5); g.fillStyle = "rgba(255,255,255,.05)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -230); g.lineTo(22, -230); g.fill(); }
    g.restore();
    for (const s of [1, 0.78]) { // o chão: dois anéis
      g.strokeStyle = s === 1 ? cor : "rgba(255,255,255,.5)"; g.lineWidth = s === 1 ? 4 : 1.5;
      g.beginPath(); g.ellipse(W / 2, 284, 118 * s * e, 25 * s * e, 0, 0, 7); g.stroke();
    }
    g.fillStyle = "rgba(10,8,18,.45)"; g.beginPath(); g.ellipse(W / 2, 284, 84 * e, 15 * e, 0, 0, 7); g.fill();
    const grao = (p, i) => {
      const x = p.x + Math.sin(t * p.v + p.f) * 14, y = (((p.y + vy * p.v * t) % 340) + 340) % 340, r = 1.5 + p.s * 3.2, a = Math.sin((y / 340) * Math.PI);
      g.globalAlpha = a * (0.4 + 0.5 * p.s); g.fillStyle = g.strokeStyle = cores[i % cores.length];
      if (forma === "bolha") { g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r + 1.5, 0, 7); g.stroke(); }
      else if (forma === "folha") { g.save(); g.translate(x, y); g.rotate(t * p.v + p.f); g.beginPath(); g.ellipse(0, 0, r + 3, r * 0.7, 0, 0, 7); g.fill(); g.restore(); }
      else if (forma === "raio") { if (Math.sin(t * 7 * p.v + p.f) > 0.75) { g.lineWidth = 2; g.beginPath(); g.moveTo(x, p.y); g.lineTo(x + 6, p.y + 8); g.lineTo(x - 1, p.y + 10); g.lineTo(x + 6, p.y + 20); g.stroke(); } }
      else { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    };
    this.graos.forEach((p, i) => i % 2 && grao(p, i));
    const spr = spriteCriatura(c.especie, this.D.criaturas[c.especie], 42, Math.floor(t * 2.2) % 2);
    const pu = this.pulo ? (agora - this.pulo) / 520 : 1, alto = pu < 1 ? Math.sin(pu * Math.PI) * 46 : 0, respira = Math.sin(t * 2.4) * 0.018;
    const L = 252, sx = (1 - respira) * (pu < 0.12 || (pu > 0.9 && pu < 1) ? 1.08 : 1), sy = (1 + respira) * (pu < 0.12 || (pu > 0.9 && pu < 1) ? 0.9 : 1);
    g.save();
    g.globalAlpha = e;
    g.translate(W / 2 + (1 - e) * 190 * (this.lado || 0), 294 - alto + (this.lado ? 0 : (1 - e) * 40));
    g.scale(sx, sy);
    g.imageSmoothingEnabled = false;
    g.drawImage(spr, -L / 2, -L, L, L);
    g.restore();
    this.graos.forEach((p, i) => i % 2 || grao(p, i));
  }
}
