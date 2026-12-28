// Ponto de entrada do cliente: loop do jogo, teclado, menus.
import { api } from "./api.js";
import { Mapa } from "./mapa.js";
import { TelaBatalha } from "./batalha.js";
import { desenharCriatura } from "./sprites.js";
import { Ambiente } from "./ambiente.js";
import { Som } from "./som.js";
import { BolsaDimensional } from "./bolsa.js";
import { Moradores, desenharRetrato } from "./moradores.js";
import { PrimeiraPessoa } from "./primeira.js";
import { Diario } from "./diario.js";
import { FichaCriatura } from "./ficha.js";
import { guardarFoto } from "./fotos.js";
import { spriteCriatura } from "./sprites.js";
import { Inicio } from "./inicio.js";
import { comNome, heroiEscolhido, nomeHeroi } from "./escolha.js";
import { HEROIS } from "./herois.js";
import { REGISTRO } from "./personagem.js";
import { aj, aoMudar, nomeTecla, qual, traduzir } from "./ajustes.js";

const $ = (id) => document.getElementById(id);
const som = new Som();
const inicio = new Inicio(som);
if (document.documentElement.classList.contains("com-inicio")) await inicio.esperarComecar(); // capa e menu primeiro
{ // o mundo é grande: avisa enquanto o chão é pintado
  const c = $("tela").getContext("2d");
  c.fillStyle = "#1e1a2b"; c.fillRect(0, 0, 960, 720);
  c.fillStyle = "#ffcf5c"; c.font = "bold 22px Courier New"; c.textAlign = "center";
  c.fillText("Gerando o mundo...", 480, 360);
  c.textAlign = "left"; // o mapa desenha as placas alinhadas pela esquerda
  await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
}
await inicio.passo(0.12, "Acordando as criaturas...");
const D = await api.dados();
await inicio.passo(0.35, "Desenhando montanhas, desertos e florestas...");
const mapa = new Mapa($("tela"), D.mapa);
mapa.sobretudo = localStorage.getItem("rpg-sobretudo") === "1"; // só visual, fica lembrado
mapa.heroi = heroiEscolhido(); // só visual, fica lembrado
await inicio.passo(0.7, "Soltando os bichos pelo mundo...");
mapa.ambiente = new Ambiente(mapa, som, D.criaturas);
const batalha = new TelaBatalha(D, (novo) => aplicarEstado(novo));
await inicio.passo(0.85, "Chamando os moradores das vilas...");
const moradores = new Moradores(mapa, D.missoes);
mapa.ambiente.moradores = moradores;
// Beta 4.0: primeira pessoa (tecla V). Cada tile novo vira um passo, igual ao andar normal.
const fp = new PrimeiraPessoa($("tela"), mapa, moradores, D.criaturas, (dx, dy) => {
  mapa.dir = dx ? (dx < 0 ? "esquerda" : "direita") : dy < 0 ? "cima" : "baixo";
  mapa.posicionar(mapa.pos.x + dx, mapa.pos.y + dy);
  som.passo(terrenoAqui());
  pendentes.push(nomeDir(dx, dy));
  enviarPassos();
});
fp.nomeAlvo = (a) => nomeAlvo(a);
if (location.search.includes("teste")) window.__teste = { fp, mapa, alternarVisao: () => alternarVisao() }; // só para os testes automáticos (?teste)
function alternarVisao() {
  if (!estado || batalha.ativa) return;
  pararDirecoes();
  // Parte 9: no celular a primeira pessoa ainda trava de vez em quando, então por enquanto ela é só do PC
  if (!fp.ativa && modoToque) { avisar("A primeira pessoa por enquanto é só no computador. No celular ela volta numa próxima atualização!"); return; }
  if (fp.ativa) { fp.desligar(); avisar(`Visão de cima (${nomeTecla("V")} para voltar à primeira pessoa)`); }
  else {
    fp.ligar();
    avisar(modoToque ? "Primeira pessoa! O analógico anda, arraste o dedo na tela para olhar (pra cima e pra baixo também), pinça com dois dedos dá zoom. Botão V volta para a visão de cima."
      : `Primeira pessoa! ${nomeTecla("W")}/${nomeTecla("S")} andam, ${nomeTecla("A")}/${nomeTecla("D")} vão de lado, mouse ou setas viram. Mouse ou PageUp/PageDown olham pra cima e pra baixo, rodinha ou +/- dão zoom. ${nomeTecla("V")} volta para a visão de cima.`);
  }
  document.documentElement.classList.toggle("primeira", fp.ativa);
}

let estado = null;
let ocupado = false;
let menuAberto = false;
const teclasDirecao = []; // pilha: a última tecla pressionada manda
let dirToque = null;       // direção do analógico (celular)
const pararDirecoes = () => { teclasDirecao.length = 0; dirToque = null; if (typeof fp !== "undefined") fp.toque = null; };

const VETOR = {
  cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0],
  "cima-esquerda": [-1, -1], "cima-direita": [1, -1], "baixo-esquerda": [-1, 1], "baixo-direita": [1, 1],
};
const nomeDir = (dx, dy) => (dy ? (dy < 0 ? "cima" : "baixo") : "") + (dx && dy ? "-" : "") + (dx ? (dx < 0 ? "esquerda" : "direita") : "");

const TECLAS = {
  ArrowUp: "cima", w: "cima", W: "cima",
  ArrowDown: "baixo", s: "baixo", S: "baixo",
  ArrowLeft: "esquerda", a: "esquerda", A: "esquerda",
  ArrowRight: "direita", d: "direita", D: "direita",
};

const tipoTag = (tipo) => `<span class="tipo-tag" style="background:${D.tipos.cores[tipo]}">${tipo}</span>`;
const bolsa = new BolsaDimensional({ D, api, som, desenharCriatura, tipoTag, aoMudar: (novo) => aplicarEstado(novo), avisar: (t) => avisar(t) });

// ---------- Estado ----------
function aplicarEstado(novo) {
  const longe = !estado || Math.abs(novo.jogador.x - mapa.pos.x) + Math.abs(novo.jogador.y - mapa.pos.y) > 1;
  mapa.posicionar(novo.jogador.x, novo.jogador.y, longe);
  if (bolsa.aberta) bolsa.estado = novo;
  receberEstado(novo);
}
function receberEstado(novo) { // tudo menos a posição (os passos na tela andam na frente do servidor)
  if (!estado) api.anotacoes().then((r) => diario.trocarNotas(r.anotacoes)).catch(() => {}); // os bilhetes dos murais
  estado = novo;
  moradores.estado = novo;
  const esc = D.missoes.escorpiao;
  mapa.ambiente.escorpiao = novo.missoes?.[esc.missao]?.estado === "ativa" ? esc : null;
  atualizarHud();
  vigiarPaginas();
}

const terrenoAqui = () => D.mapa.terrenos[mapa.tile(mapa.pos.x, mapa.pos.y)]?.nome || estado?.terreno;
function atualizarHud() {
  if (!estado) return;
  const regiao = mapa.ambiente.regiao;
  $("hud-terreno").textContent = `📍 ${regiao ? regiao + " · " : ""}${terrenoAqui()}`;
  $("hud-som").textContent = som.mudo ? "🔇" : "🔊";
  const y = estado.yanjiro;
  if (y) {
    $("nivel-yanjiro").querySelector("span").textContent = HEROIS[mapa.heroi].nome;
    $("nivel-yanjiro").querySelector("b").textContent = y.nivel;
    $("nivel-yanjiro").querySelector(".cheio-xp").style.width = `${(100 * (y.xp - y.xp_nivel)) / (y.xp_proximo - y.xp_nivel)}%`;
  }
  $("bt-foto").classList.toggle("oculto", !estado.itens?.camera);
  fp.temCamera = !!estado.itens?.camera;
}

// Faixa com o nome do lugar quando o jogador chega numa região nova
let regiaoAtual = null, regiaoVista = null, desdeQuando = 0, timerFaixa;
function vigiarRegiao(agora) {
  const r = mapa.ambiente.regiao;
  if (!r || !estado) return;
  if (!$("hud-terreno").textContent.endsWith(terrenoAqui()) || !$("hud-terreno").textContent.includes(r)) atualizarHud();
  if (r !== regiaoVista) { regiaoVista = r; desdeQuando = agora; return; }
  if (r === regiaoAtual || agora - desdeQuando < 500) return; // evita piscar na divisa
  regiaoAtual = r;
  atualizarHud();
  if (batalha.ativa) return;
  const f = $("faixa-regiao");
  f.textContent = r;
  f.classList.remove("oculto", "some");
  void f.offsetWidth;
  f.classList.add("aparece");
  clearTimeout(timerFaixa);
  timerFaixa = setTimeout(() => f.classList.add("some"), 2600);
}

let timerAviso;
function avisar(texto) {
  $("aviso").textContent = texto;
  $("aviso").classList.remove("oculto");
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => $("aviso").classList.add("oculto"), Math.max(2500, Math.min(9000, texto.length * 55))); // texto comprido fica mais tempo
}

// ---------- Movimento ----------
// O personagem anda na hora, na tela (o cliente conhece o mapa). Os passos vão para o
// servidor em lotes, sem esperar a resposta: pela internet isso evita o "anda e para".
// O servidor confere cada passo; se discordar, a posição dele vale.
const pendentes = [];
let enviando = false;
const livre = (x, y) => { const t = D.mapa.terrenos[mapa.tile(x, y)]; return !!t && !t.bloqueia && !moradores.em(x, y); }; // ninguém atravessa os moradores

function direcaoTeclado() { // duas setas juntas (uma vertical e uma horizontal) = diagonal
  let v = 0, h = 0;
  for (const d of teclasDirecao) {
    if (d === "cima" || d === "baixo") v = VETOR[d][1];
    else h = VETOR[d][0];
  }
  return v || h ? nomeDir(h, v) : null;
}

function resolverPasso(dir) { // na diagonal, se bater numa quina, escorrega pelo lado livre
  const { x, y } = mapa.pos, [dx, dy] = VETOR[dir];
  if (dx && dy) {
    if (livre(x + dx, y + dy) && livre(x + dx, y) && livre(x, y + dy)) return [dx, dy];
    if (livre(x + dx, y)) return [dx, 0];
    if (livre(x, y + dy)) return [0, dy];
    return null;
  }
  return livre(x + dx, y + dy) ? [dx, dy] : null;
}

// Movimento mais controlado:
// - o próximo passo só é decidido quando o atual está quase no fim (antes era com 1/3 do
//   caminho ainda faltando, e ao soltar a tecla ele andava um quadrado a mais);
// - parado, um toque rápido numa direção nova só VIRA o Yanjiro; segurando, ele anda.
const QUASE_CHEGANDO = 0.15, TEMPO_VIRAR = 90;
let dirAntes = null, dirDesde = 0;
function tentarPasso() {
  const dir = dirToque || direcaoTeclado();
  const agora = performance.now();
  if (dir !== dirAntes) { dirAntes = dir; dirDesde = agora; }
  if (fp.ativa) return; // na primeira pessoa quem anda é o primeira.js
  if (!dir || ocupado || batalha.ativa || menuAberto || bolsa.aberta || conversa || cena || diario.ocupando || !estado) return;
  const falta = Math.hypot(mapa.vis.x - mapa.pos.x, mapa.vis.y - mapa.pos.y);
  if (falta > QUASE_CHEGANDO) return; // termina o passo atual
  const [vx, vy] = VETOR[dir];
  const virado = vx ? (vx < 0 ? "esquerda" : "direita") : vy < 0 ? "cima" : "baixo";
  if (falta === 0 && virado !== mapa.dir && agora - dirDesde < TEMPO_VIRAR) { mapa.dir = virado; return; }
  mapa.dir = virado; // vira mesmo se não der para andar
  const passo = resolverPasso(dir);
  if (!passo) return;
  const [dx, dy] = passo;
  if (!dy) mapa.dir = dx < 0 ? "esquerda" : "direita";
  else if (!dx) mapa.dir = dy < 0 ? "cima" : "baixo";
  mapa.posicionar(mapa.pos.x + dx, mapa.pos.y + dy);
  som.passo(terrenoAqui());
  pendentes.push(nomeDir(dx, dy));
  enviarPassos();
}

async function enviarPassos() {
  if (enviando || !pendentes.length) return;
  enviando = true;
  const lote = pendentes.splice(0, 24);
  try {
    const r = await api.mover(lote);
    receberEstado(r.estado);
    const j = r.estado.jogador;
    if (!pendentes.length && (j.x !== mapa.pos.x || j.y !== mapa.pos.y)) mapa.posicionar(j.x, j.y); // correção
    if (r.eventos.length) avisar(r.eventos.join(" "));
    if (r.visita) visitaEsperando = r.visita; // chega quando o jogador estiver livre (ver quadro)
  } catch (e) {
    avisar(e.message);
    pendentes.length = 0;
    try { const { estado: s } = await api.estado(); if (s) aplicarEstado(s); } catch {}
  } finally {
    enviando = false;
    if (pendentes.length) enviarPassos();
  }
}

async function sincronizar() { // espera o servidor alcançar o que já foi andado na tela
  while (enviando || pendentes.length) await new Promise((ok) => setTimeout(ok, 25));
}

// Batalha: começa quando o jogador encosta numa criatura selvagem do mapa
let fimBatalha = 0, batalhaAntes = false;
mapa.ambiente.aoEncostar = (b) => {
  if (inicio.naCapa || ocupado || batalha.ativa || menuAberto || bolsa.aberta || conversa || cena || diario.ocupando || !estado || estado.batalha) return false;
  if (performance.now() - fimBatalha < 1500) return false; // um respiro depois de cada batalha
  if (!estado.time.some((c) => c.hp > 0)) return false;   // time sem forças: elas só passam
  iniciarEncontro(b);
  return true;
};

async function iniciarEncontro(b) {
  ocupado = true;
  pararDirecoes();
  try {
    await sincronizar();
    const r = await api.encontro(b.especie, Math.floor(b.x / 16), Math.floor((b.y - 1) / 16));
    aplicarEstado(r.estado);
    await new Promise((ok) => setTimeout(ok, 200));
    batalha.regiao = mapa.ambiente.regiao;
    batalha.abrir(r.estado, r.eventos);
  } catch (e) {
    avisar(e.message);
  } finally {
    ocupado = false;
  }
}

addEventListener("pointerdown", () => som.iniciar());
inicio.aoMudarSom = atualizarHud;
inicio.escolha.aoEscolher = (id) => { mapa.heroi = id; atualizarHud(); inicio.fecharPainel(); if (inicio.pausado) inicio.continuar(); avisar(`Agora você é o ${HEROIS[id].nome}! (${tecla("P")} para trocar)`); };
function abrirPersonagens() {
  if (!estado || batalha.ativa || menuAberto || bolsa.aberta || conversa || diario.ocupando || estado.batalha) return;
  pararDirecoes();
  inicio.abrirPainel("personagens");
}

function alternarSom() {
  som.iniciar();
  som.alternarMudo();
  atualizarHud();
  avisar(som.mudo ? `Som desligado (${tecla("M")} para ligar)` : `Som ligado (${tecla("M")} para desligar)`);
}
function alternarSobretudo() {
  mapa.sobretudo = !mapa.sobretudo;
  localStorage.setItem("rpg-sobretudo", mapa.sobretudo ? "1" : "0");
  const { nome: quem, roupa } = HEROIS[mapa.heroi];
  avisar(mapa.sobretudo ? `${quem} vestiu ${roupa.nome} (${tecla("C")} para tirar)` : `${quem} tirou ${roupa.nome} (${tecla("C")} para vestir)`);
}
function alternarBolsa() {
  if (!estado || batalha.ativa || menuAberto || conversa || diario.ocupando || estado.batalha) return;
  if (bolsa.aberta) return bolsa.fechar();
  pararDirecoes();
  som.iniciar();
  $("faixa-regiao").classList.add("oculto"); // o nome do lugar não fica por cima da fenda
  bolsa.abrir(estado);
}
function alternarTime() {
  if (!estado || batalha.ativa || bolsa.aberta || conversa || diario.ocupando) return;
  menuAberto ? fecharTime() : abrirTime();
}

// ---------- Celular / tablet ----------
let modoToque = false;
const tecla = (t) => (modoToque ? `botão ${t}` : nomeTecla(t));
function mostrarTeclas() { // os textos da tela seguem as teclas escolhidas nas configurações
  const T = nomeTecla;
  $("hud-teclas").textContent = `${T("w")}${T("a")}${T("s")}${T("d")} · ${T("e")} fala · ${T("f")} foto · ${T("j")} diário · ${T("t")} time · ${T("b")} bolsa · ${T("c")} casaco · ${T("p")} herói · ${T("m")} som · ${T("v")} visão`;
  mapa.teclaE = tecla("E"); mapa.teclaL = tecla("L");
}
aoMudar((k) => { if (k === "teclas") { pararDirecoes(); mostrarTeclas(); } });
mostrarTeclas();
function ligarModoToque() {
  if (modoToque) return;
  modoToque = true;
  mapa.teclaE = tecla("E"); mapa.teclaL = tecla("L");
  document.documentElement.classList.add("toque");
  fp.ligarToque($("tela"));
  ajustarEscala();
}
function ajustarEscala() { // o jogo (968×728) é encolhido ou ampliado para caber na tela
  const escala = Math.min(innerWidth / 968, innerHeight / 728);
  // no PC só encolhe, quando a janela é menor que o jogo (antes a parte de baixo ficava cortada)
  $("jogo").style.zoom = !modoToque && escala < 1 ? escala.toFixed(3) : "";
  if (!modoToque) return;
  document.documentElement.style.setProperty("--escala", escala.toFixed(3));
}
if (matchMedia("(pointer: coarse)").matches) ligarModoToque();
addEventListener("touchstart", ligarModoToque, { passive: true });
addEventListener("resize", ajustarEscala);
ajustarEscala();
addEventListener("orientationchange", () => setTimeout(ajustarEscala, 200));

{ // analógico de bolinha: segura e arrasta; 8 direções (inclui as diagonais)
  const pad = $("analogico"), bola = $("bolinha");
  const OITO = ["direita", "baixo-direita", "baixo", "baixo-esquerda", "esquerda", "cima-esquerda", "cima", "cima-direita"];
  const ler = (e) => {
    const r = pad.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const raio = r.width * 0.32, d = Math.hypot(dx, dy);
    if (d > raio) { dx *= raio / d; dy *= raio / d; }
    bola.style.transform = `translate(${dx}px, ${dy}px)`;
    fp.toque = d < r.width * 0.08 ? null : { x: dx / raio, y: dy / raio }; // primeira pessoa: o vetor inteiro
    if (d < r.width * 0.16) { dirToque = null; return; } // zona morta no meio (maior: menos passo sem querer)
    const ang = Math.atan2(dy, dx);
    if (dirToque) { // "trava" na direção atual: só troca quando o dedo passa bem da divisa
      const atual = OITO.indexOf(dirToque) * (Math.PI / 4);
      let dif = Math.abs(ang - atual) % (Math.PI * 2);
      if (dif > Math.PI) dif = Math.PI * 2 - dif;
      if (dif < Math.PI / 8 + 0.17) return;
    }
    const setor = Math.round(ang / (Math.PI / 4));
    dirToque = OITO[(setor + 8) % 8];
  };
  const soltar = () => { dirToque = null; fp.toque = null; bola.style.transform = ""; pad.classList.remove("segurando"); };
  pad.addEventListener("pointerdown", (e) => {
    e.preventDefault(); som.iniciar(); pad.setPointerCapture(e.pointerId); pad.classList.add("segurando"); ler(e);
  });
  pad.addEventListener("pointermove", (e) => { if (pad.hasPointerCapture(e.pointerId)) ler(e); });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(ev, soltar);
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
}
$("bt-time").onclick = alternarTime;
$("bt-falar").onclick = () => { som.iniciar(); falar(); };
$("bt-ler").onclick = () => { som.iniciar(); lerMural(); };
$("bt-foto").onclick = () => { som.iniciar(); tirarFoto(); };
$("bt-diario").onclick = () => { som.iniciar(); alternarDiario(); };
$("bt-visao").onclick = () => { som.iniciar(); alternarVisao(); };
fp.aoTocar = () => falar(); // tocar na tela mirando em alguém = botão E
$("bt-bolsa").onclick = alternarBolsa;
// Sair do jogo: só existe no app do celular (o APK põe window.AppAndroid); no navegador é só fechar a aba
if (window.AppAndroid?.sair) $("bt-sair").classList.remove("oculto");
$("bt-sair").onclick = () => { pararDirecoes(); $("sair").classList.remove("oculto"); };
$("sair-nao").onclick = () => $("sair").classList.add("oculto");
$("sair-sim").onclick = () => window.AppAndroid?.sair();
$("bt-sobretudo").onclick = () => { if (!batalha.ativa) alternarSobretudo(); };
$("bt-personagem").onclick = () => { som.iniciar(); abrirPersonagens(); };
$("bt-som").onclick = alternarSom;
addEventListener("keydown", (e) => {
  som.iniciar(); // o navegador só libera o som depois de uma tecla ou clique
  if (e.ctrlKey || e.altKey || e.metaKey) return; // Ctrl+C, Ctrl+F... são do navegador, não do jogo
  if (cena) { if (!e.repeat) cena.pulou = true; e.preventDefault(); return; }
  if (diario.editando) return e.key === "Escape" ? diario.fecharEditor() : undefined; // escrevendo uma anotação
  if (diario.aberto && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); return e.repeat ? undefined : diario.vizinha(e.key === "ArrowLeft" ? -1 : 1); }
  if (ficha.aberta) {
    if (e.key === "Escape") return ficha.fechar();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); return ficha.mudar(e.key === "ArrowLeft" ? -1 : 1); }
  }
  const k = traduzir(e); // a tecla que o jogador escolheu vira a de fábrica
  if (diario.lendo) { // lendo um mural: L ou Esc fecham, E passa para a escrita, R responde; as setas rolam o texto
    if (e.repeat) return;
    if (k === "l" || e.key === "Escape") return diario.fecharLeitor();
    if (k === "e") { e.preventDefault(); diario.editarLido(); }
    else if (e.key.toLowerCase() === "r") { e.preventDefault(); diario.responderLido(); }
    return;
  }
  if (k === "m" && !e.repeat) return alternarSom();
  if (k === "c" && !e.repeat && !batalha.ativa) return alternarSobretudo();
  if (conversa) { // conversando: E/Enter/Espaço avançam, Esc fecha
    if (["e", "Enter", " "].includes(k) && !e.repeat) { e.preventDefault(); botaoPrincipal(); }
    else if (e.key === "Escape") fecharDialogo();
    return;
  }
  if (k === "e" && !e.repeat) { e.preventDefault(); return falar(); } // sem isso, o "e" iria parar dentro do bilhete
  if (k === "l" && !e.repeat) return lerMural();
  if (k === "f" && !e.repeat) return tirarFoto();
  if (k === "j" && !e.repeat) return alternarDiario();
  if (k === "v" && !e.repeat && !menuAberto && !bolsa.aberta && !diario.aberto) return alternarVisao();
  if (k === "p" && !e.repeat) return abrirPersonagens();
  if (e.key === "Escape" && diario.aberto) return diario.fechar();
  const dir = TECLAS[k];
  if (dir) {
    e.preventDefault();
    if (!teclasDirecao.includes(dir)) teclasDirecao.push(dir);
  } else if (k === "t") {
    alternarTime();
  } else if (k === "b" && !e.repeat) {
    alternarBolsa();
  } else if (e.key === "Escape" && bolsa.aberta) {
    bolsa.fechar();
  } else if (e.key === "Escape" && menuAberto) {
    fecharTime();
  } else if (e.key === "Escape" && !e.repeat && !modoToque && estado && !batalha.ativa && $("atualizacao").classList.contains("oculto")) {
    pararDirecoes();
    inicio.pausar();
  }
});
addEventListener("keyup", (e) => {
  const i = teclasDirecao.indexOf(TECLAS[traduzir(e)]);
  if (i >= 0) teclasDirecao.splice(i, 1);
});
addEventListener("blur", pararDirecoes);

// ---------- Menu do time ----------
const ficha = new FichaCriatura({ D, som, tipoTag, aoLiderar: async (i) => {
  try {
    const r = await api.lider(i);
    aplicarEstado(r.estado);
    som.tocar("missao", 0.5);
    abrirTime();
    ficha.abrir(estado.time, 0);
  } catch (e) { avisar(e.message); }
} });
function abrirTime() {
  menuAberto = true;
  pararDirecoes();
  ficha.conhecidas = new Set([...estado.time, ...estado.caixa].map((c) => c.especie)); // as outras evoluções aparecem como sombra
  $("lista-time").replaceChildren(...estado.time.map((c, i) => {
    const b = document.createElement("button"), pct = (100 * c.hp) / c.hp_max;
    b.type = "button";
    b.className = `membro${c.hp <= 0 ? " caida" : ""}`;
    b.style.cssText = `--q:${i};--cor:${D.tipos.cores[c.tipo]}`;
    b.innerHTML = `<canvas width="84" height="84"></canvas><span class="membro-info"><b>${c.nome}</b>${i === 0 ? '<span class="lider">★ líder</span>' : ""}<br>Nível ${c.nivel} ${tipoTag(c.tipo)}
      <span class="barra"><span class="hp${pct < 20 ? " baixo" : pct < 50 ? " medio" : ""}" style="width:${pct}%"></span></span><small>${c.hp <= 0 ? "sem forças" : `vida ${c.hp}/${c.hp_max}`}</small></span><span class="seta">›</span>`;
    b.onclick = () => ficha.abrir(estado.time, i);
    return b;
  }));
  $("time-bolsa").textContent = estado.caixa.length ? `Na bolsa dimensional (${tecla("B")}): ${estado.caixa.length} ${estado.caixa.length === 1 ? "criatura" : "criaturas"}` : "";
  $("menu-time").classList.remove("oculto");
  cancelAnimationFrame(abrirTime.raf);
  let antes = -1;
  const passo = (t) => { // as criaturas se mexem na lista
    if (!menuAberto) return;
    const q = Math.floor(t / 450) % 2;
    if (q !== antes) [...$("lista-time").querySelectorAll("canvas")].forEach((cv, i) => {
      const g = cv.getContext("2d"), c = estado.time[i];
      if (!c) return;
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, 84, 84);
      g.drawImage(spriteCriatura(c.especie, D.criaturas[c.especie], 84, c.hp > 0 ? (q + i) % 2 : 0), 0, 0, 84, 84);
    });
    antes = q;
    abrirTime.raf = requestAnimationFrame(passo);
  };
  abrirTime.raf = requestAnimationFrame(passo);
}

function fecharTime() {
  menuAberto = false;
  ficha.fechar();
  $("menu-time").classList.add("oculto");
}
$("time-fechar").onclick = fecharTime;

// ---------- Beta 3.0: conversar com os moradores ----------
let conversa = null; // { d: diálogo do servidor, i: fala atual, npc }
// Leu o bilhete de um amigo: ele confere o mural, tira uma foto e anota no diário. Qualquer tecla ou toque pula a cena.
let cena = null;
function fotoDoBilhete(n) { // o mural de perto, com o papel do amigo
  const c = Object.assign(document.createElement("canvas"), { width: 480, height: 360 }), g = c.getContext("2d"), serifa = 'Georgia, "Noto Serif", serif';
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "#9a6a3c" : "#a87644"; g.fillRect(0, i * 60, 480, 60); g.fillStyle = "#6e4826"; g.fillRect(0, i * 60, 480, 3); for (let k = 0; k < 5; k++) { g.fillStyle = "rgba(70,40,16,.28)"; g.fillRect((i * 97 + k * 113) % 470, i * 60 + 14 + ((k * 17) % 38), 46, 2); } }
  g.translate(240, 180); g.rotate(-0.025); g.translate(-240, -180);
  g.fillStyle = "rgba(40,20,8,.4)"; g.fillRect(57, 31, 376, 310); g.fillStyle = "#fbf2d8"; g.fillRect(50, 24, 376, 310);
  g.fillStyle = "#7a2a1e"; g.font = `bold 25px ${serifa}`; g.fillText(n.titulo, 70, 68, 336);
  g.font = `19px ${serifa}`; g.fillStyle = "#3a2a1c";
  const linhas = [];
  for (const p of n.texto.split("\n")) { let l = ""; for (const w of p.split(" ")) { if (l && g.measureText(`${l} ${w}`).width > 336) { linhas.push(l); l = w; } else l = l ? `${l} ${w}` : w; } linhas.push(l); }
  linhas.slice(0, 8).forEach((l, i) => g.fillText(i === 7 && linhas.length > 8 ? `${l}…` : l, 70, 100 + i * 25, 336));
  g.fillStyle = "#6b2a1e"; g.textAlign = "right"; g.font = 'italic 28px "Segoe Print", "Dancing Script", "Z003", "URW Chancery L", cursive'; g.fillText(HEROIS[n.autor].nome, 406, 318);
  g.fillStyle = "#c8323a"; g.beginPath(); g.arc(238, 30, 9, 0, 7); g.fill(); g.fillStyle = "#ff9a94"; g.fillRect(233, 25, 4, 4);
  return c;
}
function mostrarPolaroide(foto, titulo, recado) {
  const pol = $("polaroide"), c = pol.querySelector("canvas");
  c.getContext("2d").drawImage(foto, 0, 0, c.width, c.height);
  pol.querySelector("span").textContent = titulo; pol.querySelector("small").textContent = recado;
  for (const id of ["flash", "polaroide"]) { const el = $(id); el.classList.add("oculto"); void el.offsetWidth; el.classList.remove("oculto"); }
  setTimeout(() => $("flash").classList.add("oculto"), 500);
  clearTimeout(tirarFoto.timer);
  tirarFoto.timer = setTimeout(() => pol.classList.add("oculto"), 3800);
}
addEventListener("pointerdown", (e) => { if (cena && !cena.pulou) { cena.pulou = true; e.preventDefault(); e.stopPropagation(); } }, true);
function lerMural() { // tecla L: só leitura
  if (!estado || ocupado || batalha.ativa || menuAberto || bolsa.aberta || conversa || diario.ocupando) return;
  const mural = mapa.muralPerto(mapa.pos);
  if (!mural) return avisar(`Chegue do lado de um mural para ler (${tecla("L")}).`);
  pararDirecoes();
  if (!diario.abrirLeitor(mural.lugar)) avisar(`Este mural está vazio. Aperte ${tecla("E")} para deixar um bilhete.`);
}
async function falar() {
  if (conversa) return botaoPrincipal();
  if (!estado || ocupado || batalha.ativa || menuAberto || bolsa.aberta || diario.ocupando) return;
  let id = null;
  if (fp.ativa) { // primeira pessoa: quem está na mira (até 2 passos), senão quem está do lado
    const mira = fp.npcNaMira();
    if (mira?.perto) id = mira.id;
    else if (!moradores.perto(mapa.pos)) {
      const b = fp.naMira();
      if (b?.tipo === "selvagem" && b.dist < 2.6) { // batalhar com quem está na frente: ela pula até o Yanjiro
        // ela pula para um quadradinho do lado do Yanjiro com o mesmo chão de onde estava (o servidor confere isso)
        const ox = Math.floor(b.ref.x / 16), oy = Math.floor((b.ref.y - 1) / 16), chao = mapa.tile(ox, oy);
        const lados = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const tx = mapa.pos.x + dx, ty = mapa.pos.y + dy;
          if ((dx || dy) && mapa.tile(tx, ty) === chao) lados.push([Math.hypot(tx - ox, ty - oy), tx, ty]);
        }
        lados.sort((p, q) => p[0] - q[0]);
        if (Math.max(Math.abs(ox - mapa.pos.x), Math.abs(oy - mapa.pos.y)) > 1) {
          if (!lados.length) return avisar("Chegue mais perto da criatura para batalhar.");
          Object.assign(b.ref, { x: lados[0][1] * 16 + 8, y: lados[0][2] * 16 + 12 });
        }
        if (!mapa.ambiente.aoEncostar(b.ref)) return;
        mapa.ambiente.bichos = mapa.ambiente.bichos.filter((o) => o !== b.ref);
        return;
      }
      if (mira) return avisar(`Chegue mais perto de ${mira.nome} para conversar.`);
    }
  }
  id ??= moradores.perto(mapa.pos);
  const mural = !id && mapa.muralPerto(mapa.pos);
  if (mural) { pararDirecoes(); return diario.abrirEditor(null, mural.lugar); }
  if (!id) return avisar(`Não tem ninguém por perto. Chegue do lado de um morador ou de um mural e aperte ${tecla("E")}.`);
  ocupado = true;
  pararDirecoes();
  try {
    await sincronizar();
    const r = await api.falar(id);
    aplicarEstado(r.estado);
    abrirDialogo(r.dialogo);
  } catch (e) {
    avisar(e.message);
  } finally {
    ocupado = false;
  }
}

function abrirDialogo(d) {
  pararDirecoes();
  const npc = D.missoes.npcs[d.npc];
  conversa = { d, i: 0, npc };
  desenharRetrato($("retrato"), npc.visual);
  $("dialogo-nome").textContent = `${npc.nome} · ${npc.vila}`;
  $("dialogo").classList.remove("oculto");
  $("faixa-regiao").classList.add("oculto");
  if (d.recompensa?.length || d.oferta) som.tocar("missao", 0.8);
  mostrarFala();
}

function mostrarFala() {
  const { d, i } = conversa, ultima = i >= d.falas.length - 1;
  som.tocar("fala", 0.7);
  $("dialogo-texto").textContent = comNome(d.falas[i]);
  const lista = $("dialogo-lista"), botoes = $("dialogo-botoes");
  let itens = [];
  if (ultima && d.oferta) itens = [`📜 ${d.titulo}: ${d.resumo}`];
  else if (ultima && d.recompensa) itens = d.recompensa.map(comNome);
  else if (ultima && d.progresso) itens = [`📜 ${d.titulo}`, ...d.progresso];
  lista.replaceChildren(...itens.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
  lista.classList.toggle("oculto", !itens.length);
  botoes.innerHTML = "";
  const botao = (texto, fn, principal) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = texto; b.onclick = fn;
    if (principal) b.classList.add("principal");
    botoes.appendChild(b);
  };
  if (!ultima) botao(`▶ Continuar${modoToque ? "" : " (E)"}`, avancarFala, true);
  else if (d.oferta) {
    botao("Agora não", fecharDialogo);
    botao(`Aceitar missão${modoToque ? "" : " (E)"}`, () => aceitarMissao(d.oferta), true);
  } else botao(`Fechar${modoToque ? "" : " (E)"}`, fecharDialogo, true);
}
function avancarFala() { conversa.i++; mostrarFala(); }
function botaoPrincipal() { $("dialogo-botoes").querySelector(".principal")?.click(); }

async function aceitarMissao(id) {
  try {
    const r = await api.aceitar(id);
    aplicarEstado(r.estado);
    fecharDialogo();
    som.tocar("missao", 0.8);
    avisar(r.eventos.join(" "));
  } catch (e) {
    avisar(e.message);
  }
}

function fecharDialogo() {
  conversa = null;
  moradores.visitante = null;
  $("dialogo").classList.add("oculto");
}

// alguém vem até o jogador (ex.: o Arqueólogo trazendo o antídoto)
let visitaEsperando = null;
function chegarVisita(v) {
  const npc = D.missoes.npcs[v.npc], { x, y } = mapa.pos;
  const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => livre(x + a, y + b)) || [1, 0];
  moradores.visitante = { npc: v.npc, visual: npc.visual, x: x + dx, y: y + dy };
  abrirDialogo(v);
}

// ---------- Beta 3.0: câmera ----------
const fotografados = new WeakSet(); // a mesma criatura/bicho só conta uma vez
const nomeAlvo = (a) => (a.startsWith("fossil") ? "Fóssil gigante" : D.missoes.alvos[a] || D.criaturas[a]?.nome || "Algo misterioso");
let tirando = false;
async function tirarFoto() {
  if (!estado?.itens?.camera || tirando || ocupado || batalha.ativa || menuAberto || bolsa.aberta || conversa || diario.ocupando) return;
  tirando = true;
  som.tocar("foto", 0.9);
  const vistos = fp.ativa ? fp.alvosVisiveis() : mapa.ambiente.alvosNaTela();
  const fosseis = fp.ativa ? fp.fosseisVisiveis() : moradores.fosseisPerto(mapa.pos);
  // a foto (polaroide no canto da tela)
  const pol = $("polaroide"), c = pol.querySelector("canvas"), g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  if (fp.ativa) g.drawImage(fp.baixo, 0, 0, fp.baixo.width, fp.baixo.height, 0, 0, c.width, c.height); // a foto sem a mira e o minimapa
  else g.drawImage($("tela"), 0, 0, 960, 720, 0, 0, c.width, c.height);
  const colar = fosseis.length ? Object.assign(document.createElement("canvas"), { width: 480, height: 360 }) : null; // cópia pequena para o diário
  colar?.getContext("2d").drawImage(c, ...(fp.ativa ? [0, 0, 960, 720] : [144, 108, 672, 504]), 0, 0, 480, 360); // na visão de cima, mais de perto
  const nomes = [...new Set([...vistos.map((v) => nomeAlvo(v.alvo)), ...(fosseis.length ? ["Fóssil gigante"] : [])])];
  pol.querySelector("span").textContent = nomes.length ? nomes.slice(0, 2).join(" e ") : "Só paisagem";
  // guarda a foto na galeria do celular ou na pasta de fotos do PC, com ou sem missão
  const recado = pol.querySelector("small");
  recado.textContent = "Guardando...";
  guardarFoto(c, mapa.ambiente.regiao || terrenoAqui() || "").then((t) => { recado.textContent = t; }, () => { recado.textContent = "Não consegui guardar a foto"; });
  for (const id of ["flash", "polaroide"]) { const el = $(id); el.classList.add("oculto"); void el.offsetWidth; el.classList.remove("oculto"); }
  setTimeout(() => $("flash").classList.add("oculto"), 500);
  clearTimeout(tirarFoto.timer);
  tirarFoto.timer = setTimeout(() => pol.classList.add("oculto"), 3800);
  const novos = vistos.filter((v) => !fotografados.has(v.ref));
  const alvos = [...novos.map((v) => v.alvo), ...fosseis];
  try {
    if (alvos.length) {
      await sincronizar();
      const r = await api.foto(alvos);
      novos.forEach((v) => fotografados.add(v.ref));
      aplicarEstado(r.estado);
      const lugar = mapa.ambiente.regiao, paginas = colar ? await diario.registrarFosseis(fosseis, colar.toDataURL("image/jpeg", 0.82), moradores.fosseis, lugar) : 0;
      if (paginas) r.eventos.push(`📓 Fóssil registrado nas anotações do ${nomeHeroi()}!`);
      if (r.eventos.length) { som.tocar("missao", 0.5); avisar(r.eventos.join(" ")); }
    }
  } catch (e) {
    avisar(e.message);
  } finally {
    setTimeout(() => { tirando = false; }, 600);
  }
}

// ---------- Diário (js/diario.js) ----------
const diario = new Diario({ D, api, som, tecla: (t) => tecla(t), nomeAlvo, desenharRetrato, avisar: (t) => avisar(t), aoUsar: async (item, i) => {
  try {
    const r = await api.usarItem(item, i);
    aplicarEstado(r.estado);
    som.tocar("missao", 0.5);
    avisar(r.eventos.join(" "));
    return r.estado;
  } catch (e) { avisar(e.message); }
} });
diario.aoMudarNotas = (l) => mapa.porBilhetes(l);
diario.aoLer = async (lugar, novos) => {
  if (!novos.length || cena || !estado) return;
  const o = mapa.ocioso, mural = mapa.murais.find((m) => m.lugar === lugar), comCamera = !!estado.itens?.camera, fotos = comCamera ? novos.map(fotoDoBilhete) : [];
  const eu = (cena = { pulou: false }), flash = () => { som.tocar("foto", 0.9); mostrarPolaroide(fotos[0], `Bilhete do ${HEROIS[novos[0].autor].nome}`, "Colada no diário"); };
  // só espera a cena chegar naquele ponto; pular (ou algo interromper a animação) libera tudo na hora
  const ate = (t) => new Promise((ok) => { const ver = () => (eu.pulou || o.nome !== "registro" || o.t >= t ? ok() : requestAnimationFrame(ver)); ver(); });
  try {
    if (!fp.ativa && o) {
      const dx = mural.x - mapa.pos.x, dy = mural.y - mapa.pos.y;
      mapa.dir = dy < 0 ? "cima" : dy > 0 ? "baixo" : dx < 0 ? "esquerda" : "direita";
      mapa.cena = true; o.comecar("registro");
      await ate(REGISTRO.camera);
      if (comCamera) { await ate(REGISTRO.foto); if (!eu.pulou) flash(); } else if (o.nome === "registro") o.t = REGISTRO.diario;
      await ate(REGISTRO.diario + 1.7);
      if (!eu.pulou) som.tocar("escrever", 0.7);
      await ate(99);
    } else if (comCamera) flash();
    for (const [i, n] of novos.entries()) await diario.registrarBilhete(n, fotos[i]?.toDataURL("image/jpeg", 0.85));
    avisar(`📓 ${nomeHeroi()} anotou no diário: ${novos.map((n) => `bilhete do ${HEROIS[n.autor].nome}`).join(" e ")}.`);
  } catch (e) { avisar(e.message); } finally { if (o?.nome === "registro") o.parar(); mapa.cena = false; cena = null; }
};
function alternarDiario() {
  if (!estado || batalha.ativa || bolsa.aberta || menuAberto || conversa) return;
  if (diario.aberto) return diario.fechar();
  pararDirecoes();
  diario.abrir(estado);
}
let paginasAntes = null, timerPagina;
function vigiarPaginas() { // o Yanjiro escreveu uma página? mostra um aviso pequeno e marca o botão do diário
  $("bt-diario").classList.toggle("nova", diario.novas(estado).length > 0);
  const n = estado.paginas?.length || 0;
  if (paginasAntes !== null && n > paginasAntes) {
    const el = $("pagina-nova");
    el.classList.add("oculto"); void el.offsetWidth; el.classList.remove("oculto");
    clearTimeout(timerPagina);
    timerPagina = setTimeout(() => el.classList.add("oculto"), 4200);
    som.tocar("escrever", 0.7);
  }
  paginasAntes = n;
}

// ---------- Início ----------
function mostrarEscolha() {
  const opcoes = $("escolha-opcoes");
  opcoes.innerHTML = "";
  for (const especie of D.iniciais) {
    const info = D.criaturas[especie];
    const b = document.createElement("button");
    b.className = "cartao";
    b.innerHTML = `<canvas width="96" height="96"></canvas><b>${info.nome}</b>${tipoTag(info.tipo)}`;
    desenharCriatura(b.querySelector("canvas"), especie, info);
    b.onclick = async () => {
      const r = await api.novoJogo(especie);
      aplicarEstado(r.estado);
      $("escolha").classList.add("oculto");
      $("hud").classList.remove("oculto");
      $("barras").classList.remove("oculto");
      avisar(`${info.nome} é seu parceiro! Encoste nas criaturas selvagens do mapa para batalhar.`);
    };
    opcoes.appendChild(b);
  }
  $("escolha").classList.remove("oculto");
}

const { estado: salvo } = await api.estado();
if (salvo) {
  aplicarEstado(salvo);
  $("hud").classList.remove("oculto");
  $("barras").classList.remove("oculto");
  if (salvo.batalha) { batalha.regiao = mapa.ambiente.regiao; batalha.abrir(salvo, ["A batalha continua!"]); }
} else {
  mapa.posicionar(...D.mapa.inicio, true); // já prepara o chão da Clareira enquanto ele escolhe
  mostrarEscolha();
}

// Botão "voltar" do celular (o APK chama isto): fecha o que estiver aberto; devolve false se não tinha nada
window.voltarDoCelular = () => {
  if (inicio.voltar()) return true;
  if (inicio.naCapa) return false;
  if (!$("sair").classList.contains("oculto")) { $("sair").classList.add("oculto"); return true; }
  if (conversa) { fecharDialogo(); return true; }
  if (cena) { cena.pulou = true; return true; }
  if (diario.lendo) { diario.fecharLeitor(); return true; }
  if (diario.editando) { diario.fecharEditor(); return true; }
  if (diario.aberto) { diario.fechar(); return true; }
  if (bolsa.aberta) { bolsa.fechar(); return true; }
  if (ficha.aberta) { ficha.fechar(); return true; }
  if (menuAberto) { fecharTime(); return true; }
  if (batalha.ativa) return true; // na batalha o voltar não faz nada (para não sair sem querer)
  return false;
};

// ---------- Atualização ----------
// O servidor diz a versão do jogo; se ela mudar com a página aberta, aparece o aviso.
function mostrarAtualizacao(novidades = []) {
  if (!$("atualizacao").classList.contains("oculto")) return;
  const ul = $("novidades");
  ul.replaceChildren(...novidades.map((n) => Object.assign(document.createElement("li"), { textContent: n })));
  ul.classList.toggle("oculto", !novidades.length);
  pararDirecoes();
  $("atualizacao").classList.remove("oculto");
}
$("bt-atualizar").onclick = () => location.reload();
setInterval(async () => {
  try {
    const { versao, novidades } = await api.versao();
    if (versao && versao !== D.versao) mostrarAtualizacao(novidades);
  } catch {} // servidor reiniciando: tenta de novo depois
}, 15000);
if (localStorage.getItem("rpg-versao") !== D.versao) {
  if (localStorage.getItem("rpg-versao")) setTimeout(() => avisar("Jogo atualizado! Aproveite as novidades."), 1500);
  localStorage.setItem("rpg-versao", D.versao);
}

// ---------- Loop ----------
let anterior = performance.now();
function quadro(agora) {
  const limite = qual().quadros; // qualidade Baixa: 30 desenhos por segundo
  if (limite && agora - anterior < 1000 / limite - 4) { requestAnimationFrame(quadro); return; }
  const dt = Math.max(0, Math.min(0.05, (agora - anterior) / 1000)); // o 1º quadro pode vir "antes" do relógio
  anterior = agora;
  const semControle = !estado || inicio.naCapa || inicio.aberto || batalha.ativa || menuAberto || bolsa.aberta || conversa || cena || diario.ocupando || !$("atualizacao").classList.contains("oculto") || !$("sair").classList.contains("oculto");
  mapa.ocupado = () => semControle || menuAberto || ocupado; // com algo aberto, o Yanjiro não começa animação
  if (fp.ativa) fp.quadro(dt, agora / 1000, !semControle && !menuAberto && !ocupado && !estado?.batalha);
  else mapa.desenhar(dt, agora / 1000);
  if (visitaEsperando && !semControle && !menuAberto && !ocupado && !enviando && !pendentes.length && !estado.batalha) {
    const v = visitaEsperando;
    visitaEsperando = null;
    chegarVisita(v);
  }
  som.abafar(inicio.naCapa || inicio.pausado || batalha.ativa || menuAberto || bolsa.aberta || diario.ocupando);
  if (batalhaAntes && !batalha.ativa) fimBatalha = agora;
  batalhaAntes = batalha.ativa;
  vigiarRegiao(agora);
  $("bt-falar").classList.toggle("perto", !!(estado && (moradores.perto(mapa.pos) || mapa.muralPerto(mapa.pos))));
  $("bt-ler").classList.toggle("oculto", !(estado && mapa.bilhetes?.has(mapa.muralPerto(mapa.pos)?.lugar)));
  document.documentElement.classList.toggle("controles-off", semControle);
  if (semControle && dirToque) pararDirecoes();
  tentarPasso();
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
await mapa.esperarChao(); // o chão em volta pronto antes de abrir
await inicio.abrirJogo(); // a tela de geração dá lugar ao jogo
