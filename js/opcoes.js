// O painel Configurações (Beta 6.0): abas Som, Imagem, Controles e Progresso. Quem abre e fecha é o inicio.js.
import { api, LOCAL } from "./api.js";
import { aj, mudar, QUALIDADES, LETRAS, ACOES, nomeTecla, trocarTecla, serve } from "./ajustes.js";
import { embrulhar, desembrulhar, paraCodigo, doCodigo } from "./progresso.js";
import { heroiEscolhido } from "./escolha.js";
import { HEROIS } from "./herois.js";

const $ = (id) => document.getElementById(id), APP = !!window.AppAndroid, ANTES = "rpg-progresso-antes";
const faz = (tag, o = {}, ...f) => { const e = Object.assign(document.createElement(tag), o); e.append(...f); return e; };

export class Opcoes {
  constructor(som) {
    this.som = som;
    this.ouvindo = null; // a função que está esperando uma tecla nova
    for (const b of document.querySelectorAll("#opcoes-abas button")) b.onclick = () => this.irPara(b.dataset.op);
    this.escolhas("op-qualidade", "qualidade", Object.entries(QUALIDADES).map(([k, q]) => [k, q.nome]));
    this.escolhas("op-letra", "letra", LETRAS);
    this.escolhas("op-lado", "canhoto", [[false, "Esquerda"], [true, "Direita"]]);
    for (const k of ["nevoa", "tempestade", "tremor"]) $("op-" + k).onclick = () => { mudar(k, !aj[k]); this.atualizar(); };
    for (const k of ["botoes", "alfa"]) $("op-" + k).oninput = (e) => { mudar(k, +e.target.value); this.atualizar(); };
    $("op-teclas-padrao").onclick = () => { this.ouvindo = null; mudar("teclas", {}); this.dizer("teclas", "As teclas voltaram para as de fábrica."); this.montarTeclas(); };
    $("op-botoes-padrao").onclick = () => { mudar("botoes", 100); mudar("alfa", 100); mudar("canhoto", false); this.atualizar(); };
    this.montarTeclas(); this.montarProgresso();
    this.irPara("som");
  }
  // um grupo de botões em que só um fica escolhido
  escolhas(id, k, lista) {
    $(id).replaceChildren(...lista.map(([v, nome]) => { const b = faz("button", { type: "button", textContent: nome, onclick: () => { mudar(k, v); this.atualizar(); } }); b.valor = v; return b; }));
    $(id).chave = k;
  }
  irPara(qual) {
    this.ouvindo = null;
    for (const b of document.querySelectorAll("#opcoes-abas button")) b.setAttribute("aria-pressed", b.dataset.op === qual);
    for (const s of document.querySelectorAll("#opcoes section")) s.classList.toggle("oculto", s.dataset.op !== qual);
    this.montarTeclas();
    if (qual === "progresso") this.verProgresso();
  }
  atualizar() {
    for (const id of ["op-qualidade", "op-letra", "op-lado"]) for (const b of $(id).children) b.setAttribute("aria-pressed", b.valor === aj[$(id).chave]);
    for (const k of ["nevoa", "tempestade", "tremor"]) { $("op-" + k).setAttribute("aria-checked", aj[k]); $("op-" + k).querySelector("b").textContent = aj[k] ? "Ligado" : "Desligado"; }
    for (const [k, a, b] of [["botoes", 70, 130], ["alfa", 20, 100]]) { const i = $("op-" + k); i.value = aj[k]; i.style.setProperty("--v", `${((aj[k] - a) / (b - a)) * 100}%`); i.nextElementSibling.textContent = `${aj[k]}%`; }
  }
  dizer(onde, texto, ruim = false) { const p = $(`op-${onde}-aviso`); p.textContent = texto; p.classList.toggle("ruim", ruim); }

  // ---------- teclas ----------
  montarTeclas() {
    $("op-teclas").replaceChildren(...ACOES.map(([a, nome]) => {
      const b = faz("button", { type: "button", textContent: this.ouvindo === a ? "aperte..." : nomeTecla(a), onclick: () => { this.ouvindo = this.ouvindo === a ? null : a; this.montarTeclas(); this.dizer("teclas", this.ouvindo ? `Aperte a tecla nova para "${nome}". Esc cancela.` : ""); $("op-teclas").querySelector(`[data-a="${a}"]`).focus(); } });
      b.dataset.a = a; b.classList.toggle("ouvindo", this.ouvindo === a); b.setAttribute("aria-label", `${nome}: tecla ${nomeTecla(a)}. Trocar`);
      return faz("div", {}, b, faz("span", { textContent: nome }));
    }));
  }
  tecla(e) { // devolve true se a tecla foi usada aqui
    if (!this.ouvindo) return false;
    if (["Shift", "CapsLock", "Control", "Alt", "Meta", "Dead"].includes(e.key)) return true;
    e.preventDefault();
    const a = this.ouvindo, t = e.key.toLowerCase(), nome = (x) => ACOES.find(([k]) => k === x)[1];
    if (e.key !== "Escape") {
      if (e.ctrlKey || e.altKey || e.metaKey || !serve(t)) { this.dizer("teclas", "Essa tecla não dá para usar. Escolha uma letra ou um número.", true); return true; }
      const outra = trocarTecla(a, t);
      this.dizer("teclas", outra ? `Pronto! Como essa tecla já era de "${nome(outra)}", as duas trocaram: agora "${nome(outra)}" é ${nomeTecla(outra)}.` : `Pronto! "${nome(a)}" agora é ${nomeTecla(a)}.`);
    } else this.dizer("teclas", "");
    this.ouvindo = null; this.montarTeclas(); $("op-teclas").querySelector(`[data-a="${a}"]`).focus();
    return true;
  }

  // ---------- progresso ----------
  montarProgresso() {
    const tentar = (f) => async () => { try { await f(); } catch (e) { this.dizer("progresso", e.message, true); } };
    if (APP) for (const id of ["pg-guardar", "pg-abrir"]) $(id).classList.add("oculto"); // o app do celular não baixa arquivos: lá é pelo código
    $("pg-guardar").onclick = tentar(async () => {
      const u = URL.createObjectURL(new Blob([await this.agora()], { type: "application/json" })), d = new Date(), z = (n) => String(n).padStart(2, "0");
      const a = faz("a", { href: u, download: `RPG de Criaturas ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}h${z(d.getMinutes())}.json` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
      this.dizer("progresso", "Arquivo guardado na sua pasta de downloads.");
    });
    $("pg-abrir").onclick = () => $("pg-arquivo").click();
    $("pg-arquivo").onchange = tentar(async () => { const f = $("pg-arquivo").files[0]; $("pg-arquivo").value = ""; if (!f) return; if (f.size > 5e6) throw new Error("Esse arquivo é grande demais para ser um progresso."); this.conferir(await f.text()); });
    $("pg-copiar").onclick = tentar(async () => {
      const c = await paraCodigo(await this.agora()), t = $("pg-codigo");
      t.value = c; let foi = false;
      try { await navigator.clipboard.writeText(c); foi = true; } catch { t.focus(); t.select(); foi = document.execCommand("copy"); }
      this.dizer("progresso", foi ? "Código copiado! Cole numa conversa ou nota sua para guardar." : "Selecione o código abaixo e copie.");
    });
    $("pg-colar").onclick = tentar(async () => { if (!$("pg-codigo").value.trim()) throw new Error("Cole o código na caixa primeiro."); this.conferir(await doCodigo($("pg-codigo").value)); });
    $("pg-desfazer").onclick = tentar(async () => this.conferir(localStorage.getItem(ANTES)));
    $("pg-nao").onclick = () => { this.novo = null; $("pg-certeza").classList.add("oculto"); };
    $("pg-sim").onclick = tentar(async () => {
      const o = this.novo; if (!o) return;
      let antes = null;
      try { antes = await this.agora(); } catch {} // ainda não tinha jogo começado
      await api.carregar(o.progresso);
      if (antes) try { localStorage.setItem(ANTES, antes); } catch {}
      if (Object.hasOwn(HEROIS, o.personagem ?? "")) localStorage.setItem("rpg-personagem", o.personagem);
      location.reload();
    });
  }
  async agora() { return embrulhar((await api.progresso()).progresso, localStorage.getItem("rpg-versao") || ""); }
  resumo(o) { const p = o.progresso, d = new Date(o.data ?? NaN), q = (x, um, varios) => `${x} ${x === 1 ? um : varios}`, n = (l) => (Array.isArray(l) ? l.length : 0); return `${HEROIS[o.personagem]?.nome ?? "Yanjiro"}, ${q(n(p.time) + n(p.caixa), "criatura", "criaturas")}, ${q(Object.values(p.missoes ?? {}).filter((m) => m?.estado === "concluida").length, "missão concluída", "missões concluídas")}${isNaN(d) ? "" : `, guardado em ${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}`; }
  conferir(texto) { // mostra o que tem dentro antes de trocar
    this.novo = desembrulhar(texto);
    $("pg-resumo").textContent = this.resumo(this.novo) + ".";
    $("pg-certeza").classList.remove("oculto"); $("pg-nao").focus(); $("pg-certeza").scrollIntoView({ block: "nearest" });
    this.dizer("progresso", "");
  }
  async verProgresso() {
    this.novo = null; $("pg-certeza").classList.add("oculto"); this.dizer("progresso", "");
    $("pg-desfazer").classList.toggle("oculto", !localStorage.getItem(ANTES));
    let tem = true;
    try { const o = desembrulhar(await this.agora()); $("pg-agora").textContent = `Agora: ${this.resumo({ ...o, data: null, personagem: heroiEscolhido() })}. ${LOCAL ? "Fica salvo neste aparelho." : "Fica salvo neste computador."}`; } catch { tem = false; $("pg-agora").textContent = "Você ainda não começou um jogo neste aparelho."; }
    $("pg-guardar").disabled = $("pg-copiar").disabled = !tem;
  }
}
