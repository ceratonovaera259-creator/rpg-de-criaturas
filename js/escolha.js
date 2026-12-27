// Escolha do personagem: ver os Bestiais de perto, girar, assistir a cada animação na hora e escolher com quem jogar.
// Por enquanto a troca é só visual: time, itens, missões e nível continuam os mesmos.
import { HEROIS, NOMES_ANIMACAO } from "./herois.js";
import { desenharPersonagem, Ocioso } from "./personagem.js";

const $ = (id) => document.getElementById(id);
const IDS = Object.keys(HEROIS), GIRO = ["baixo", "direita", "cima", "esquerda"];
export function heroiEscolhido() { const id = localStorage.getItem("rpg-personagem"); return IDS.includes(id) ? id : "yanjiro"; }
export const nomeHeroi = () => HEROIS[heroiEscolhido()].nome;
export const nomeDe = (id) => (Object.hasOwn(HEROIS, id ?? "") ? HEROIS[id].nome : ""); // quem assinou uma anotação (as antigas não têm)
export const comNome = (t) => t.replaceAll("Yanjiro", nomeHeroi()); // textos que chamam o jogador pelo nome

export class EscolhaPersonagem {
  constructor(som) {
    this.som = som;
    this.aoEscolher = null; // o main.js põe aqui quando o jogo carrega
    this.aoTrocar = null; // a capa (inicio.js) também quer saber
    this.ocioso = new Ocioso();
    $("heroi-esq").onclick = () => this.girar(-1);
    $("heroi-dir").onclick = () => this.girar(1);
    $("heroi-roupa").onclick = () => { this.vestido = !this.vestido; this.botaoRoupa(); }; // só para ver aqui; no jogo é a tecla C
    $("heroi-usar").onclick = () => this.usar();
    $("herois-lista").replaceChildren(...IDS.map((id) => {
      const b = document.createElement("button"), c = document.createElement("canvas"), n = document.createElement("span");
      b.type = "button"; b.dataset.id = id; b.style.setProperty("--cor", HEROIS[id].cor);
      c.width = 76; c.height = 62; n.textContent = HEROIS[id].nome;
      b.append(c, n); b.onclick = () => this.ver(id);
      return b;
    }));
  }
  abrir() {
    for (const b of $("herois-lista").children) { // retrato: do peito para cima
      const g = b.querySelector("canvas").getContext("2d"); g.clearRect(0, 0, 76, 62);
      desenharPersonagem(g, 38 - 24, HEROIS[b.dataset.id].altura * 116 - 45, { heroi: b.dataset.id, dir: "baixo", t: 0 });
    }
    this.vestido = localStorage.getItem("rpg-sobretudo") === "1";
    this.ver(heroiEscolhido());
    $("herois-lista").querySelector(".vendo").focus({ preventScroll: true });
    this.antes = performance.now();
    const quadro = (agora) => { this.raf = requestAnimationFrame(quadro); this.desenhar(Math.min(0.05, Math.max(0, (agora - this.antes) / 1000)), agora / 1000); this.antes = agora; };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(quadro);
  }
  fechar() { cancelAnimationFrame(this.raf); }
  vizinho(d) { const id = IDS[(IDS.indexOf(this.id) + d + IDS.length) % IDS.length]; this.ver(id); $("herois-lista").querySelector(".vendo").focus({ preventScroll: true }); }
  girar(d) { this.ocioso.parar(); this.giro = (this.giro + d + 4) % 4; }

  ver(id) {
    const h = HEROIS[id];
    this.id = id; this.giro = 0;
    this.ocioso.trocar(id); this.ocioso.parar();
    for (const b of $("herois-lista").children) { b.classList.toggle("vendo", b.dataset.id === id); b.setAttribute("aria-pressed", b.dataset.id === id); }
    $("personagens").style.setProperty("--cor", h.cor);
    $("heroi-nome").textContent = h.nome;
    $("heroi-jeito").textContent = h.jeito;
    const dados = [["Posição", h.posicao], ["Elemento", h.elemento], ["Idade", `${h.idade} anos`], ["Altura", h.alturaM], ["Peso", h.peso], ...(h.ser ? [["Ser do elemento", h.ser]] : [])];
    $("heroi-dados").replaceChildren(...dados.map(([a, b]) => { const d = document.createElement("div"); d.append(Object.assign(document.createElement("dt"), { textContent: a }), Object.assign(document.createElement("dd"), { textContent: b })); return d; }));
    $("heroi-animacoes").replaceChildren(...h.animacoes.map((n) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = NOMES_ANIMACAO[n]; b.dataset.nome = n;
      b.onclick = () => { this.giro = 0; this.ocioso.comecar(n); };
      return b;
    }));
    this.botaoUsar(); this.botaoRoupa();
  }
  botaoRoupa() { const b = $("heroi-roupa"), t = this.vestido ? "Tirar" : "Vestir"; b.textContent = t; b.setAttribute("aria-label", `${t} ${HEROIS[this.id].roupa.nome}`); }
  botaoUsar() { const atual = this.id === heroiEscolhido(); $("heroi-usar").textContent = atual ? `Você está com o ${HEROIS[this.id].nome}` : `Jogar com o ${HEROIS[this.id].nome}`; $("heroi-usar").disabled = atual; }
  usar() {
    localStorage.setItem("rpg-personagem", this.id);
    this.botaoUsar();
    this.som.iniciar(); this.som.tocar("missao", 0.5);
    this.aoTrocar?.(this.id);
    this.aoEscolher?.(this.id);
  }

  desenhar(dt, t) {
    const c = $("heroi-palco"), g = c.getContext("2d"), o = this.ocioso;
    if (o.nome) o.passar(dt, true); // aqui as animações só tocam quando ele pede
    for (const b of $("heroi-animacoes").children) b.classList.toggle("tocando", b.dataset.nome === o.nome);
    g.fillStyle = "#6fae5c"; g.fillRect(0, 0, 250, 216);
    for (let i = 0; i < 90; i++) { const x = (i * 97) % 250, y = (i * 61) % 216; g.fillStyle = i % 3 ? "#629f50" : "#86c26e"; g.fillRect(x, y, 3, 3); g.fillRect(x + 3, y - 3, 3, 3); }
    desenharPersonagem(g, 125 - 24, 184 - 46, { heroi: this.id, dir: GIRO[this.giro], t, piscando: t % 3.5 < 0.13, sobretudo: this.vestido, ocioso: o, chao: "G" });
  }
}
