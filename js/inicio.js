// Tela inicial (PC e celular): a capa em camadas que se mexem, o menu, as configurações, os créditos e a tela "gerando o mundo".
// No PC, Esc no meio do jogo abre o menu de pausa, com as mesmas configurações.
// As imagens (img/pc-*.webp) são feitas por ferramentas/gerar_capa.py.
import { CREDITOS, REDES } from "./creditos.js";
import { EscolhaPersonagem, heroiEscolhido } from "./escolha.js";
import { Opcoes } from "./opcoes.js";
import { nomeTecla } from "./ajustes.js";

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const QUADROS = 12, COLUNAS = 4, LH = 880, AH = 1024; // folha de quadros do personagem (igual a capa_pc.js)
const CAMADAS = [["pc-fundo", 5], ["ser", 11], ["pc-frente", 16], ["heroi", 16], ["pc-parceiros", 21]]; // [imagem, quanto desliza com o mouse]
// A capa de cada personagem: a folha dele, o ser do elemento, onde fica a mão aberta (na cena de 960 × 540) e as cores da luz e das faíscas
const CAPAS = {
  yanjiro: { folha: "pc-heroi", ser: "pc-dragao", mao: [784, 256], luz: "255,120,40", faiscas: ["#ffd84a", "#ff7a2a", "#c87aff"] },
  sanjo: { folha: "pc-heroi-sanjo", ser: "pc-ser-sanjo", mao: [787, 268], luz: "138,76,255", faiscas: ["#b48aff", "#7a3fe0", "#e0ccff"] },
  aeshren: { folha: "pc-heroi-aeshren", ser: "pc-ser-aeshren", mao: [784, 252], luz: "90,230,140", faiscas: ["#b8ffd0", "#4fd07e", "#ffffff"] },
  velkram: { folha: "pc-heroi-velkram", ser: "pc-ser-velkram", mao: [806, 250], luz: "255,200,90", faiscas: ["#ffd25a", "#c9a071", "#fff2b8"], parado: true },
  tharion: { folha: "pc-heroi-tharion", ser: "pc-ser-tharion", mao: [771, 252], luz: "170,195,255", faiscas: ["#ffffff", "#c9d6fa", "#a896e0"] },
};
const TOQUE = document.documentElement.classList.contains("toque"); // celular ou tablet (posta pelo index.html)
const DICAS = TOQUE ? [
  "Toque no botão E perto de um morador para conversar e pegar missões.",
  "Toque no botão da câmera para tirar uma foto do que está na tela.",
  "Toque no J para abrir o diário. Lá você também pode escrever suas anotações.",
  "Toque no B para abrir a Bolsa Dimensional.",
  "Toque no P para trocar de personagem.",
  "Toque no C para vestir ou tirar o sobretudo.",
  "Toque no T e escolha uma criatura para ver tudo sobre ela.",
  "Fique parado um pouco e observe o que o seu personagem faz.",
] : [
  "Aperte E perto de um morador para conversar e pegar missões.",
  "Aperte F para tirar uma foto. Ela fica guardada na sua pasta de fotos.",
  "Aperte J para abrir o diário. Lá você também pode escrever suas anotações.",
  "Aperte B para abrir a Bolsa Dimensional.",
  "Aperte V para ver o mundo com os olhos do personagem.",
  "Aperte P para trocar de personagem.",
  "Aperte C para vestir ou tirar o sobretudo.",
  "Aperte T e clique numa criatura para ver tudo sobre ela.",
  "Fique parado um pouco e observe o que o seu personagem faz.",
];
const ICONES = {
  Instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.2" cy="6.8" r="1" class="cheio"/>',
  Facebook: '<path d="M14 21v-8h3l.5-3.500H14V7.600c0-1.100.500-1.900 2-1.900h1.700V2.700C17 2.600 16.200 2.500 15.300 2.500 12.700 2.500 11 4.100 11 7v2.500H8V13h3v8z" class="cheio"/>',
  YouTube: '<rect x="2" y="5" width="20" height="14" rx="4.500"/><path d="M10 9l5.500 3-5.500 3z" class="cheio"/>',
};

export class Inicio {
  constructor(som) {
    this.som = som;
    this.painel = null; // "opcoes" | "creditos" | "personagens" | null
    this.escolha = new EscolhaPersonagem(som);
    this.pausado = false;
    this.naCapa = false;
    this.parado = localStorage.getItem("rpg-capa-parada") === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.opcoes = new Opcoes(som);
    this.montarPaineis();
    // com um painel ou a pausa abertos, as teclas são do menu e não chegam no jogo
    addEventListener("keydown", (e) => {
      if (!this.aberto && !this.naCapa) return;
      e.stopImmediatePropagation();
      if (this.painel === "opcoes" && this.opcoes.tecla(e)) return; // escolhendo uma tecla nova
      if (e.target.tagName === "TEXTAREA" && e.key !== "Escape") return;
      if (e.key === "Escape") { e.preventDefault(); if (this.painel) this.fecharPainel(); else if (this.pausado) this.continuar(); return; }
      if (this.painel === "personagens" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); return this.escolha.vizinho(e.key === "ArrowLeft" ? -1 : 1); }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const onde = this.painel ? $(this.painel) : this.pausado ? $("pausa") : $("inicio-menu");
      const l = [...onde.querySelectorAll("button, input")].filter((b) => b.offsetParent), i = l.indexOf(document.activeElement);
      if (l.length) { e.preventDefault(); l[(i + (e.key === "ArrowDown" ? 1 : i < 0 ? 0 : -1) + l.length) % l.length].focus(); }
    }, true);
  }
  get aberto() { return !!this.painel || this.pausado; }

  // ---------- capa ----------
  // Mostra a capa e só termina quando o jogador escolhe "Começar jogo"
  async esperarComecar() {
    this.naCapa = true;
    window.voltarDoCelular = () => this.voltar(); // o jogo ainda não carregou: por enquanto o voltar só fecha os painéis (depois o main.js assume)
    const cena = $("inicio-cena");
    this.camadas = CAMADAS.map(([n, quanto]) => {
      let el;
      if (n === "heroi") { el = document.createElement("canvas"); el.width = LH; el.height = AH; this.heroi = el.getContext("2d"); }
      else { el = new Image(); if (n !== "ser") el.src = `img/${n}.webp`; el.alt = ""; el.draggable = false; }
      el.className = n === "heroi" ? "heroi" : `camada ${n}`;
      cena.append(el);
      return { el, quanto, nome: n };
    });
    const ar = document.createElement("canvas"); ar.className = "ar"; ar.width = 960; ar.height = 540; cena.append(ar);
    this.ar = ar.getContext("2d");
    this.rodape();
    this.mouse = { x: 0, y: 0, vx: 0, vy: 0 };
    const mover = (e) => { this.mouse.x = (e.clientX / innerWidth) * 2 - 1; this.mouse.y = (e.clientY / innerHeight) * 2 - 1; };
    if (!TOQUE) addEventListener("pointermove", mover); // no celular a cena passeia sozinha
    $("inicio-personagens").onclick = () => this.abrirPainel("personagens");
    $("inicio-opcoes").onclick = () => this.abrirPainel("opcoes");
    $("inicio-creditos").onclick = () => this.abrirPainel("creditos");
    this.escolha.aoTrocar = (id) => { if (this.naCapa) { this.fecharPainel(); this.vestirCapa(id); } }; // trocou de personagem: a capa muda na hora
    const fixas = this.camadas.filter((c) => c.el.decode && c.nome !== "ser").map((c) => c.el.decode());
    await Promise.allSettled([this.vestirCapa(heroiEscolhido()), ...fixas]); // aparece tudo junto
    $("inicio").classList.add("pronta");
    $("inicio-comecar").focus({ preventScroll: true, focusVisible: false });
    requestAnimationFrame((t) => this.quadro(t));
    await new Promise((ok) => { $("inicio-comecar").onclick = ok; });
    removeEventListener("pointermove", mover);
    this.som.iniciar(); // o navegador só libera o som depois de um clique
    this.desde = performance.now();
    this.dica = Math.floor(Math.random() * DICAS.length);
    $("gerando-dica").textContent = DICAS[this.dica].replace(/^Aperte (\w) /, (_, k) => `Aperte ${nomeTecla(k)} `);
    $("inicio").classList.add("gerando");
    $("gerando").setAttribute("aria-hidden", "false");
    await new Promise((ok) => setTimeout(ok, 420)); // deixa a tela trocar antes do trabalho pesado
  }
  // Põe na capa o personagem escolhido e o ser do elemento dele. A capa antiga só sai quando a nova já carregou
  async vestirCapa(id) {
    const vez = this.vez = (this.vez ?? 0) + 1, capa = CAPAS[id] ?? CAPAS.yanjiro, [folha, ser] = [capa.folha, capa.ser].map((n) => Object.assign(new Image(), { src: `img/${n}.webp`, alt: "", draggable: false }));
    const primeira = !this.capa, camada = this.camadas.find((c) => c.nome === "ser"), tela = this.heroi.canvas;
    try { await Promise.all([folha.decode(), ser.decode()]); } catch { if (primeira && id !== "yanjiro" && vez === this.vez) await this.vestirCapa("yanjiro"); return; } // sem internet e sem cópia guardada
    if (vez !== this.vez || !this.camadas) return; // já escolheu outro, ou o jogo começou
    if (!primeira) { // some e volta, bem rápido
      for (const e of [tela, camada.el]) e.style.opacity = 0;
      await new Promise((ok) => setTimeout(ok, 220));
      if (vez !== this.vez || !this.camadas) return;
    }
    ser.className = `camada ser${capa.parado ? " parado" : ""}`; ser.style.opacity = primeira ? 1 : 0;
    camada.el.replaceWith(ser); camada.el = ser;
    this.capa = capa; this.folha = folha; this.ultimo = 0;
    this.heroi.clearRect(0, 0, LH, AH); this.heroi.drawImage(folha, 0, 0, LH, AH, 0, 0, LH, AH);
    ser.offsetWidth; // para o navegador perceber a mudança
    for (const e of [tela, ser]) e.style.opacity = 1;
  }
  // Avança a barra. Devolve depois que a tela mostrou o passo (gerar o mundo ocupa o navegador inteiro)
  async passo(quanto, texto) {
    if (!this.naCapa) return;
    $("gerando-barra").style.transform = `scaleX(${quanto})`;
    $("gerando-texto").textContent = texto;
    await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
  }
  async abrirJogo() {
    if (!this.naCapa) return;
    await this.passo(1, "Pronto!");
    await new Promise((ok) => setTimeout(ok, Math.max(450, 2200 - (performance.now() - this.desde)))); // dá tempo de ler a dica
    this.naCapa = false;
    document.activeElement?.blur();
    $("inicio").classList.add("saindo");
    setTimeout(() => { document.documentElement.classList.remove("com-inicio"); $("inicio-cena").replaceChildren(); this.camadas = this.folha = this.capa = null; }, 600);
  }

  quadro(agora) {
    if (!this.camadas || !this.capa || $("inicio").classList.contains("gerando")) return; // durante a geração a cena fica quieta
    requestAnimationFrame((t) => this.quadro(t));
    if (this.parado) { if (!this.quieta) { this.quieta = true; this.ar.clearRect(0, 0, 960, 540); for (const c of this.camadas) c.el.style.transform = ""; } return; }
    this.quieta = false;
    const t = agora / 1000, m = this.mouse;
    if (TOQUE) { m.x = Math.sin(t * 0.32) * 0.8; m.y = Math.sin(t * 0.47) * 0.6; }
    m.vx += (m.x - m.vx) * 0.05; m.vy += (m.y - m.vy) * 0.05;
    const e = $("inicio-cena").clientWidth / 960;
    for (const c of this.camadas) {
      const voa = c.nome === "ser" ? this.capa.parado ? [0, Math.sin(t * 0.9) * 2.5] : [Math.sin(t * 0.45) * 5, Math.sin(t * 0.8) * 5] : [0, 0];
      c.el.style.transform = `translate3d(${(-m.vx * c.quanto + voa[0]) * e}px, ${(-m.vy * c.quanto * 0.45 + voa[1]) * e}px, 0)`;
    }
    const q = Math.floor(t * 7.5) % QUADROS;
    if (q !== this.ultimo) { this.ultimo = q; this.heroi.clearRect(0, 0, LH, AH); this.heroi.drawImage(this.folha, (q % COLUNAS) * LH, Math.floor(q / COLUNAS) * AH, LH, AH, 0, 0, LH, AH); }
    this.particulas(t, -m.vx, -m.vy);
  }
  // faíscas do elemento, vaga-lumes da floresta, brilho do vulcão e uma estrela cadente de vez em quando
  particulas(t, mx, my) {
    const g = this.ar, sorte = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
    g.clearRect(0, 0, 960, 540);
    const luz = (x, y, r, cor, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${cor},${a})`); q.addColorStop(1, `rgba(${cor},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    g.globalCompositeOperation = "lighter";
    const hx = mx * 16, hy = my * 7, { mao: [X, Y], luz: cor, faiscas } = this.capa;
    luz(X + hx, Y - 6 + hy, 88, cor, 0.26 + 0.05 * Math.sin(t * 9) + 0.04 * Math.sin(t * 13.7));
    luz(842 + mx * 5, 180 + my * 2, 62, "255,80,30", 0.2 + 0.1 * Math.sin(t * 1.3));
    for (let i = 0; i < 30; i++) { // faíscas subindo da mão
      const v = (t * (0.22 + sorte(i, 1) * 0.22) + sorte(i, 2)) % 1, x = X + hx + (sorte(i, 3) - 0.5) * 22 + Math.sin(t * 2 + i) * 9 * v + v * 34, y = Y + hy - v * 170, r = (1 - v) * (1 + sorte(i, 4) * 1.5);
      g.fillStyle = faiscas[i % 3]; g.globalAlpha = Math.min(1, v * 8) * (1 - v); g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 24; i++) { // vaga-lumes
      const x = 20 + sorte(i, 5) * 520 + Math.sin(t * 0.4 + i * 1.7) * 18 + mx * 12, y = 372 + sorte(i, 6) * 150 + Math.sin(t * 0.6 + i * 2.3) * 11, a = Math.max(0, Math.sin(t * (0.7 + sorte(i, 7)) + i * 3));
      if (a > 0.05) { luz(x, y, 8, "200,255,120", a * 0.6); g.fillStyle = `rgba(250,255,210,${a})`; g.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); }
    }
    const n = Math.floor(t / 7), s = (t % 7) / 0.9; // estrela cadente
    if (s < 1) { const x = 330 + sorte(n, 8) * 260 + s * 130, y = 14 + sorte(n, 9) * 50 + s * 48, q = g.createLinearGradient(x, y, x - 54, y - 20); q.addColorStop(0, `rgba(255,255,255,${Math.sin(s * Math.PI)})`); q.addColorStop(1, "rgba(160,200,255,0)"); g.strokeStyle = q; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 54, y - 20); g.stroke(); }
    g.globalCompositeOperation = "source-over";
  }

  rodape() {
    $("inicio-redes").replaceChildren(...REDES.filter((r) => r.url || !window.RPG_LOCAL).map((r) => {
      const a = document.createElement("a");
      a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[r.nome]}</svg><span>${r.nome}</span>`;
      if (r.url) { a.href = r.url; a.target = "_blank"; a.rel = "noopener"; }
      else { a.className = "sem-link"; a.title = "O endereço ainda não foi colocado (cliente/js/creditos.js)"; }
      return a;
    }));
  }

  // ---------- configurações e créditos ----------
  montarPaineis() {
    const som = this.som;
    for (const i of document.querySelectorAll("#opcoes input[data-volume]")) {
      const mostra = () => { i.nextElementSibling.textContent = `${i.value}%`; i.style.setProperty("--v", `${i.value}%`); };
      i.value = Math.round(som.vol[i.dataset.volume] * 100); mostra();
      i.oninput = () => { som.iniciar(); som.volume(i.dataset.volume, i.value / 100); mostra(); };
    }
    $("op-som").onclick = () => { som.iniciar(); som.alternarMudo(); this.atualizar(); this.aoMudarSom?.(); };
    $("op-cheia").onclick = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch {} this.atualizar(); };
    if (window.AppAndroid || !document.documentElement.requestFullscreen) $("op-cheia").classList.add("oculto"); // o app já é em tela cheia
    addEventListener("fullscreenchange", () => this.atualizar());
    $("op-capa").onclick = () => { this.parado = !this.parado; localStorage.setItem("rpg-capa-parada", this.parado ? "1" : "0"); this.atualizar(); };
    $("creditos-lista").replaceChildren(...CREDITOS.flatMap(([o, quem]) => [Object.assign(document.createElement("dt"), { textContent: o }), Object.assign(document.createElement("dd"), { textContent: quem })]));
    for (const b of document.querySelectorAll(".painel-voltar")) b.onclick = () => this.fecharPainel();
    $("pausa-continuar").onclick = () => this.continuar();
    $("pausa-personagens").onclick = () => this.abrirPainel("personagens");
    $("pausa-opcoes").onclick = () => this.abrirPainel("opcoes");
    $("pausa-creditos").onclick = () => this.abrirPainel("creditos");
    $("pausa-inicio").onclick = () => location.reload(); // o progresso é salvo a cada passo
  }
  atualizar() {
    const liga = (id, sim) => { $(id).setAttribute("aria-checked", sim); $(id).querySelector("b").textContent = sim ? "Ligado" : "Desligado"; };
    liga("op-som", !this.som.mudo); liga("op-cheia", !!document.fullscreenElement); liga("op-capa", !this.parado);
    this.opcoes.atualizar();
  }
  abrirPainel(nome) {
    this.antes = document.activeElement;
    this.painel = nome;
    this.atualizar();
    $(nome).classList.remove("oculto");
    if (nome === "personagens") return this.escolha.abrir();
    if (nome === "opcoes") { this.opcoes.irPara("som"); return $("opcoes-abas").firstElementChild.focus({ preventScroll: true }); }
    $(nome).querySelector("input, .painel-voltar").focus({ preventScroll: true });
  }
  // botão voltar do celular: devolve true se tinha algo do menu para fechar
  voltar() {
    if (this.painel) { this.fecharPainel(); return true; }
    if (this.pausado) { this.continuar(); return true; }
    return false;
  }
  fecharPainel() {
    $(this.painel).classList.add("oculto");
    if (this.painel === "personagens") this.escolha.fechar();
    this.painel = null;
    this.antes?.focus?.();
  }

  // ---------- pausa ----------
  pausar() { this.pausado = true; $("pausa").classList.remove("oculto"); $("pausa-continuar").focus({ preventScroll: true }); }
  continuar() { this.pausado = false; $("pausa").classList.add("oculto"); document.activeElement?.blur(); }
}
