// Ponto de entrada do cliente: loop do jogo, teclado, menus.
import { api } from "./api.js";
import { Mapa } from "./mapa.js";
import { TelaBatalha } from "./batalha.js";
import { desenharCriatura } from "./sprites.js";
import { Ambiente } from "./ambiente.js";
import { Som } from "./som.js";
import { BolsaDimensional } from "./bolsa.js";

const $ = (id) => document.getElementById(id);
{ // o mundo é grande: avisa enquanto o chão é pintado
  const c = $("tela").getContext("2d");
  c.fillStyle = "#1e1a2b"; c.fillRect(0, 0, 960, 720);
  c.fillStyle = "#ffcf5c"; c.font = "bold 22px Courier New"; c.textAlign = "center";
  c.fillText("Gerando o mundo...", 480, 360);
  c.textAlign = "left"; // o mapa desenha as placas alinhadas pela esquerda
  await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
}
const D = await api.dados();
const som = new Som();
const mapa = new Mapa($("tela"), D.mapa);
mapa.sobretudo = localStorage.getItem("rpg-sobretudo") === "1"; // só visual, fica lembrado
mapa.ambiente = new Ambiente(mapa, som, D.criaturas);
const batalha = new TelaBatalha(D, (novo) => aplicarEstado(novo));

let estado = null;
let ocupado = false;
let menuAberto = false;
const teclasDirecao = []; // pilha: a última tecla pressionada manda
let dirToque = null;       // direção do analógico (celular)
const pararDirecoes = () => { teclasDirecao.length = 0; dirToque = null; };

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
  estado = novo;
  mapa.posicionar(novo.jogador.x, novo.jogador.y, longe);
  if (bolsa.aberta) bolsa.estado = novo;
  atualizarHud();
}

const terrenoAqui = () => D.mapa.terrenos[mapa.tile(mapa.pos.x, mapa.pos.y)]?.nome || estado?.terreno;
function atualizarHud() {
  if (!estado) return;
  const regiao = mapa.ambiente.regiao;
  $("hud-terreno").textContent = `📍 ${regiao ? regiao + " · " : ""}${terrenoAqui()}`;
  $("hud-som").textContent = som.mudo ? "🔇" : "🔊";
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
  timerAviso = setTimeout(() => $("aviso").classList.add("oculto"), 2500);
}

// ---------- Movimento ----------
// O personagem anda na hora, na tela (o cliente conhece o mapa). Os passos vão para o
// servidor em lotes, sem esperar a resposta: pela internet isso evita o "anda e para".
// O servidor confere cada passo; se discordar, a posição dele vale.
const pendentes = [];
let enviando = false;
const livre = (x, y) => { const t = D.mapa.terrenos[mapa.tile(x, y)]; return !!t && !t.bloqueia; };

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
  if (!dir || ocupado || batalha.ativa || menuAberto || bolsa.aberta || !estado) return;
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
    estado = r.estado;
    const j = r.estado.jogador;
    if (!pendentes.length && (j.x !== mapa.pos.x || j.y !== mapa.pos.y)) mapa.posicionar(j.x, j.y); // correção
    atualizarHud();
    if (r.eventos.length) avisar(r.eventos.join(" "));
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
  if (ocupado || batalha.ativa || menuAberto || bolsa.aberta || !estado || estado.batalha) return false;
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

function alternarSom() {
  som.iniciar();
  som.alternarMudo();
  atualizarHud();
  avisar(som.mudo ? `Som desligado (${tecla("M")} para ligar)` : `Som ligado (${tecla("M")} para desligar)`);
}
function alternarSobretudo() {
  mapa.sobretudo = !mapa.sobretudo;
  localStorage.setItem("rpg-sobretudo", mapa.sobretudo ? "1" : "0");
  avisar(mapa.sobretudo ? `Yanjiro vestiu o sobretudo (${tecla("C")} para tirar)` : `Yanjiro tirou o sobretudo (${tecla("C")} para vestir)`);
}
function alternarBolsa() {
  if (!estado || batalha.ativa || menuAberto || estado.batalha) return;
  if (bolsa.aberta) return bolsa.fechar();
  pararDirecoes();
  som.iniciar();
  $("faixa-regiao").classList.add("oculto"); // o nome do lugar não fica por cima da fenda
  bolsa.abrir(estado);
}
function alternarTime() {
  if (!estado || batalha.ativa || bolsa.aberta) return;
  menuAberto ? fecharTime() : abrirTime();
}

// ---------- Celular / tablet ----------
let modoToque = false;
const tecla = (t) => (modoToque ? `botão ${t}` : t);
function ligarModoToque() {
  if (modoToque) return;
  modoToque = true;
  document.documentElement.classList.add("toque");
  ajustarEscala();
}
function ajustarEscala() { // o jogo (968×728) é encolhido ou ampliado para caber na tela
  if (!modoToque) return;
  const escala = Math.min(innerWidth / 968, innerHeight / 728);
  document.documentElement.style.setProperty("--escala", escala.toFixed(3));
}
if (matchMedia("(pointer: coarse)").matches) ligarModoToque();
addEventListener("touchstart", ligarModoToque, { passive: true });
addEventListener("resize", ajustarEscala);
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
  const soltar = () => { dirToque = null; bola.style.transform = ""; pad.classList.remove("segurando"); };
  pad.addEventListener("pointerdown", (e) => {
    e.preventDefault(); som.iniciar(); pad.setPointerCapture(e.pointerId); pad.classList.add("segurando"); ler(e);
  });
  pad.addEventListener("pointermove", (e) => { if (pad.hasPointerCapture(e.pointerId)) ler(e); });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(ev, soltar);
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
}
$("bt-time").onclick = alternarTime;
$("bt-bolsa").onclick = alternarBolsa;
$("bt-sobretudo").onclick = () => { if (!batalha.ativa) alternarSobretudo(); };
$("bt-som").onclick = alternarSom;
addEventListener("keydown", (e) => {
  som.iniciar(); // o navegador só libera o som depois de uma tecla ou clique
  if ((e.key === "m" || e.key === "M") && !e.repeat) return alternarSom();
  if ((e.key === "c" || e.key === "C") && !e.repeat && !batalha.ativa) return alternarSobretudo();
  const dir = TECLAS[e.key];
  if (dir) {
    e.preventDefault();
    if (!teclasDirecao.includes(dir)) teclasDirecao.push(dir);
  } else if (e.key === "t" || e.key === "T") {
    alternarTime();
  } else if ((e.key === "b" || e.key === "B") && !e.repeat) {
    alternarBolsa();
  } else if (e.key === "Escape" && bolsa.aberta) {
    bolsa.fechar();
  } else if (e.key === "Escape" && menuAberto) {
    fecharTime();
  }
});
addEventListener("keyup", (e) => {
  const i = teclasDirecao.indexOf(TECLAS[e.key]);
  if (i >= 0) teclasDirecao.splice(i, 1);
});
addEventListener("blur", pararDirecoes);

// ---------- Menu do time ----------
function textoEvolucoes(especie) {
  const evos = D.criaturas[especie].evolucoes || [];
  return evos.map((e) => `→ ${D.criaturas[e.para].nome} (nv ${e.nivel}${e.terreno ? ` no ${e.terreno}` : ""})`).join("<br>");
}

function abrirTime() {
  menuAberto = true;
  pararDirecoes();
  const lista = $("lista-time");
  lista.innerHTML = "";
  estado.time.forEach((c, i) => {
    const div = document.createElement("div");
    div.className = "membro";
    const pct = (100 * c.hp) / c.hp_max;
    div.innerHTML = `
      <canvas width="64" height="64"></canvas>
      <div>
        <b>${c.nome}</b> Nv ${c.nivel} ${tipoTag(c.tipo)}
        <div class="barra"><div class="hp${pct < 20 ? " baixo" : pct < 50 ? " medio" : ""}" style="width:${pct}%"></div></div>
        HP ${c.hp}/${c.hp_max} · XP ${c.xp - c.xp_nivel}/${c.xp_proximo - c.xp_nivel}<br>
        ${c.golpes.map((g) => g.nome).join(", ")}<br>
        <span class="dica">${textoEvolucoes(c.especie)}</span>
      </div>`;
    desenharCriatura(div.querySelector("canvas"), c.especie, D.criaturas[c.especie]);
    if (i > 0) {
      const b = document.createElement("button");
      b.textContent = "Liderar";
      b.onclick = async () => {
        const r = await api.lider(i);
        aplicarEstado(r.estado);
        abrirTime();
      };
      div.lastElementChild.appendChild(b);
    }
    lista.appendChild(div);
  });
  if (estado.caixa.length) {
    const p = document.createElement("p");
    p.className = "dica";
    p.textContent = `Na bolsa dimensional (${tecla("B")} para abrir): ${estado.caixa.map((c) => c.nome).join(", ")}`;
    lista.appendChild(p);
  }
  $("menu-time").classList.remove("oculto");
}

function fecharTime() {
  menuAberto = false;
  $("menu-time").classList.add("oculto");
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
  mostrarEscolha();
}

// Botão "voltar" do celular (o APK chama isto): fecha o que estiver aberto; devolve false se não tinha nada
window.voltarDoCelular = () => {
  if (bolsa.aberta) { bolsa.fechar(); return true; }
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
  const dt = Math.max(0, Math.min(0.05, (agora - anterior) / 1000)); // o 1º quadro pode vir "antes" do relógio
  anterior = agora;
  mapa.desenhar(dt, agora / 1000);
  som.abafar(batalha.ativa || menuAberto || bolsa.aberta);
  if (batalhaAntes && !batalha.ativa) fimBatalha = agora;
  batalhaAntes = batalha.ativa;
  vigiarRegiao(agora);
  const semControle = !estado || batalha.ativa || bolsa.aberta || !$("atualizacao").classList.contains("oculto");
  document.documentElement.classList.toggle("controles-off", semControle);
  if (semControle && dirToque) pararDirecoes();
  tentarPasso();
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
