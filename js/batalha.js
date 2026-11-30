// Tela de batalha: mostra o log do servidor passo a passo e oferece as ações.
import { api } from "./api.js";
import { desenharCriatura } from "./sprites.js";

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export class TelaBatalha {
  constructor(D, aoTerminar) {
    this.D = D;
    this.aoTerminar = aoTerminar;
    this.el = document.getElementById("batalha");
    this.msg = document.getElementById("msg-batalha");
    this.acoes = document.getElementById("acoes");
    this.ativa = false;
  }

  tipoTag(tipo) {
    return `<span class="tipo-tag" style="background:${this.D.tipos.cores[tipo]}">${tipo}</span>`;
  }

  async abrir(estado, mensagens) {
    this.ativa = true;
    this.estado = estado;
    this.el.className = `tela-cheia terreno-${estado.batalha.terreno}`;
    this.acoes.innerHTML = "";
    this.render();
    await this.mostrar(mensagens);
    this.continuar();
  }

  render() {
    const b = this.estado.batalha;
    this.preencher("inimigo", b.inimigo);
    this.preencher("jogador", this.estado.time[b.ativo]);
  }

  preencher(lado, c) {
    const el = this.el.querySelector(`.lado.${lado}`);
    el.querySelector(".nome").textContent = c.nome;
    el.querySelector(".nivel").textContent = `Nv ${c.nivel}`;
    el.querySelector(".tipo").innerHTML = this.tipoTag(c.tipo);
    this.barraHp(lado, c.hp, c.hp_max);
    const xp = el.querySelector(".xp-fill");
    if (xp) xp.style.width = `${(100 * (c.xp - c.xp_nivel)) / (c.xp_proximo - c.xp_nivel)}%`;
    const sprite = el.querySelector(".sprite");
    if (sprite.dataset.especie !== c.especie) {
      desenharCriatura(sprite, c.especie, this.D.criaturas[c.especie]);
      sprite.dataset.especie = c.especie;
    }
    el.dataset.hpMax = c.hp_max;
  }

  barraHp(lado, hp, hpMax) {
    const el = this.el.querySelector(`.lado.${lado}`);
    const pct = Math.max(0, (100 * hp) / hpMax);
    const barra = el.querySelector(".hp");
    barra.style.width = `${pct}%`;
    barra.className = "hp" + (pct < 20 ? " baixo" : pct < 50 ? " medio" : "");
    const txt = el.querySelector(".hp-texto");
    if (txt) txt.textContent = `${hp} / ${hpMax}`;
  }

  async mostrar(log) {
    for (const item of log) {
      if (typeof item === "string") {
        this.msg.textContent = item;
        await esperar(950);
      } else if ("troca" in item) {
        this.preencher("jogador", this.estado.time[item.troca]);
      } else if ("lado" in item) {
        const el = this.el.querySelector(`.lado.${item.lado}`);
        const sprite = el.querySelector(".sprite");
        sprite.classList.remove("acerto"); void sprite.offsetWidth; sprite.classList.add("acerto");
        this.barraHp(item.lado, item.hp, Number(el.dataset.hpMax));
        await esperar(450);
      }
    }
  }

  botao(html, aoClicar, desativado = false, cor = null) {
    const b = document.createElement("button");
    b.innerHTML = html;
    b.disabled = desativado;
    if (cor) b.style.borderLeft = `8px solid ${cor}`;
    b.onclick = aoClicar;
    this.acoes.appendChild(b);
  }

  continuar() {
    if (this.estado.batalha.precisa_trocar) this.menuTime(true);
    else this.menuPrincipal();
  }

  menuPrincipal() {
    const jog = this.estado.time[this.estado.batalha.ativo];
    this.msg.textContent = `O que ${jog.nome} vai fazer?`;
    this.acoes.innerHTML = "";
    this.botao("⚔️ Lutar", () => this.menuGolpes());
    this.botao("🐾 Time", () => this.menuTime(false));
    this.botao("💎 Capturar", () => this.executar({ acao: "capturar" }));
    this.botao("🏃 Fugir", () => this.executar({ acao: "fugir" }));
  }

  menuGolpes() {
    const jog = this.estado.time[this.estado.batalha.ativo];
    this.acoes.innerHTML = "";
    jog.golpes.forEach((g, i) => {
      this.botao(`${g.nome}<small>${g.tipo} · poder ${g.poder} · ${g.precisao}%</small>`,
        () => this.executar({ acao: "golpe", indice: i }), false, this.D.tipos.cores[g.tipo]);
    });
    this.botao("↩ Voltar", () => this.menuPrincipal());
  }

  menuTime(forcado) {
    const b = this.estado.batalha;
    this.msg.textContent = forcado ? "Escolha a próxima criatura!" : "Trocar para qual criatura?";
    this.acoes.innerHTML = "";
    this.estado.time.forEach((c, i) => {
      this.botao(`${c.nome} Nv${c.nivel}<small>HP ${c.hp}/${c.hp_max}</small>`,
        () => this.executar({ acao: "trocar", indice: i }), c.hp <= 0 || i === b.ativo,
        this.D.tipos.cores[c.tipo]);
    });
    if (!forcado) this.botao("↩ Voltar", () => this.menuPrincipal());
  }

  async executar(corpo) {
    this.acoes.querySelectorAll("button").forEach((b) => (b.disabled = true));
    let r;
    try {
      r = await api.batalha(corpo);
    } catch (e) {
      await this.mostrar([e.message]);
      return this.continuar();
    }
    await this.mostrar(r.log);
    this.estado = r.estado;
    if (r.estado.batalha) {
      this.render();
      this.continuar();
    } else {
      this.ativa = false;
      this.el.classList.add("oculto");
      this.aoTerminar(r.estado);
    }
  }
}
