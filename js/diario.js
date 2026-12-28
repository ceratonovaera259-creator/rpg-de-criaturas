// Diário do personagem escolhido (o nome dele aparece em tudo): um livro com quatro partes (missões, itens, o diário dele e as anotações do jogador).
// A folha da esquerda é a lista; a da direita mostra o que foi escolhido.
const $ = (id) => document.getElementById(id);
import { comNome, heroiEscolhido, nomeDe, nomeHeroi } from "./escolha.js";
const PARTES = { costelas: "costelas", cranio: "crânio", espinha: "espinha", presa: "presa", asa: "asa", cauda: "cauda" }; // os fósseis do mapa.json
const ABAS = ["missoes", "itens", "yanjiro", "notas"];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export class Diario {
  // aoUsar(item, i): usa o item na criatura i e devolve o estado novo
  constructor({ D, api, som, tecla, nomeAlvo, desenharRetrato, aoUsar, avisar }) {
    Object.assign(this, { D, api, som, tecla, nomeAlvo, desenharRetrato, aoUsar, avisar });
    this.aberto = false;
    this.aba = "missoes";
    this.filtro = "pendentes";
    this.sel = {}; // o que está escolhido em cada parte
    this.notas = [];
    this.aoLer = null; // terminou de ler um mural: o main.js mostra o personagem anotando
    this.aoMudarNotas = null; // o mapa mostra os bilhetes nos murais
    $("diario-fechar").onclick = () => this.fechar();
    for (const b of document.querySelectorAll("#diario .aba")) b.onclick = () => this.irPara(b.dataset.aba);
    $("nota-cancelar").onclick = () => this.fecharEditor();
    $("nota-guardar").onclick = () => this.guardarNota();
    $("nota-arrancar").onclick = async () => { // tirar o bilhete do mural
      const b = $("nota-arrancar");
      if (!b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = "Arrancar mesmo?"; return; }
      try { this.trocarNotas((await this.api.anotacoes({ apagar: this.nota })).anotacoes); this.fecharEditor(); this.som.tocar("pagina", 0.7); this.avisar("Você arrancou o bilhete do mural."); } catch (e) { this.avisar(e.message); }
    };
    $("leitor-fechar").onclick = () => this.fecharLeitor();
    $("leitor-editar").onclick = () => this.editarLido();
    $("leitor-responder").onclick = () => this.responderLido();
    $("nota-editor").addEventListener("keydown", (e) => { // digitando, as teclas não são do jogo
      e.stopPropagation();
      if (e.key === "Escape") this.fecharEditor();
      else if (e.key === "Enter" && (e.ctrlKey || e.target.id === "nota-titulo")) { e.preventDefault(); e.ctrlKey ? this.guardarNota() : $("nota-texto").focus(); }
    });
  }
  get ocupando() { return this.aberto || this.editando || this.lendo; } // o jogo espera
  get lendo() { return !$("nota-leitor").classList.contains("oculto"); }
  get editando() { return !$("nota-editor").classList.contains("oculto"); }

  abrir(estado) {
    document.querySelector('#diario .aba[data-aba="yanjiro"]').textContent = nomeHeroi();
    this.estado = estado;
    this.aberto = true;
    const el = $("diario");
    el.classList.remove("oculto", "abrindo"); void el.offsetWidth; el.classList.add("abrindo");
    this.som.tocar("livro", 0.9);
    this.montar();
    this.api.anotacoes().then((r) => { this.trocarNotas(r.anotacoes); if (this.aberto && this.aba === "notas") this.montar(); }).catch((e) => this.avisar(e.message));
  }
  fechar() {
    if (this.editando) this.fecharEditor();
    this.aberto = false;
    $("diario").classList.add("oculto");
    this.som.tocar("pagina", 0.7);
  }
  // página que o Yanjiro escreveu e o jogador ainda não leu
  lidas() { try { return new Set(JSON.parse(localStorage.getItem("rpg-paginas-lidas")) || []); } catch { return new Set(); } }
  novas(estado = this.estado) { const l = this.lidas(); return (estado?.paginas || []).filter((p) => !l.has(p)); }

  irPara(aba) {
    if (aba === this.aba || !ABAS.includes(aba)) return;
    const frente = ABAS.indexOf(aba) > ABAS.indexOf(this.aba), folha = $("folha-virando");
    const antes = { esq: $("folha-esq").innerHTML, dir: $("folha-dir").innerHTML };
    this.aba = aba;
    this.montar();
    // a folha vira levando a página antiga de um lado e a nova do outro
    folha.children[0].innerHTML = frente ? antes.dir : $("folha-dir").innerHTML;
    folha.children[1].innerHTML = frente ? $("folha-esq").innerHTML : antes.esq;
    folha.className = ""; void folha.offsetWidth; folha.className = frente ? "vai" : "volta";
    clearTimeout(this.tempo);
    this.tempo = setTimeout(() => { folha.className = "oculto"; }, 560);
    this.som.tocar("pagina", 0.9);
  }
  vizinha(d) { this.irPara(ABAS[ABAS.indexOf(this.aba) + d]); }

  montar() {
    for (const b of document.querySelectorAll("#diario .aba")) {
      b.classList.toggle("ativa", b.dataset.aba === this.aba);
      b.classList.toggle("nova", b.dataset.aba === "yanjiro" && this.novas().length > 0);
    }
    const esq = $("folha-esq"), dir = $("folha-dir");
    esq.replaceChildren(); dir.replaceChildren();
    ({ missoes: () => this.abaMissoes(esq, dir), itens: () => this.abaItens(esq, dir), yanjiro: () => this.abaYanjiro(esq, dir), notas: () => this.abaNotas(esq, dir) })[this.aba]();
  }

  // ---------- peças ----------
  linhas(esq, itens, escolhido, vazio) {
    const ul = document.createElement("div");
    ul.className = "lista";
    if (!itens.length) ul.innerHTML = `<p class="vazio">${vazio}</p>`;
    itens.forEach((it, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `linha ${it.classe || ""}${it.id === escolhido ? " sel" : ""}`;
      b.style.setProperty("--q", Math.min(i, 12));
      b.innerHTML = `<span class="ico">${it.ico}</span><span class="txt"><b>${it.titulo}</b>${it.sub ? `<small>${it.sub}</small>` : ""}</span>`;
      b.onclick = () => { this.sel[this.aba] = it.id; this.som.tocar("fala", 0.6); const topo = ul.scrollTop; this.montar(); const l = $("folha-esq").querySelector(".lista"); l.classList.add("parada"); l.scrollTop = topo; };
      ul.appendChild(b);
    });
    esq.appendChild(ul);
  }
  escolha(itens) { const s = this.sel[this.aba]; return itens.some((i) => i.id === s) ? s : itens[0]?.id; }
  titulo(el, texto, sub = "") { el.insertAdjacentHTML("beforeend", `<h2>${texto}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}`); }
  botao(el, texto, fn, classe = "") { const b = document.createElement("button"); b.type = "button"; b.className = `bt-papel ${classe}`; b.textContent = texto; b.onclick = fn; el.appendChild(b); return b; }

  // ---------- missões ----------
  grupo(m) {
    const reg = this.estado.missoes[m.id];
    return !reg ? "bloqueadas" : reg.estado === "concluida" ? "concluidas" : "pendentes";
  }
  livre(m) { return !m.requer || this.estado.missoes[m.requer]?.estado === "concluida"; } // já dá para pegar
  objetivo(o, reg) {
    const D = this.D, todos = [...this.estado.time, ...this.estado.caixa];
    if (o.tipo === "visitar") { const ok = !!reg?.visitas?.includes(o.lugar); return { ico: "🧭", texto: `Encontrar: ${o.lugar}`, tem: ok ? 1 : 0, qtd: 1 }; }
    if (o.tipo === "foto") return { ico: "📸", texto: `Fotografar: ${this.nomeAlvo(o.alvo)}`, tem: Math.min(o.qtd, reg?.fotos?.[o.alvo] || 0), qtd: o.qtd };
    if (o.tipo === "derrotar") return { ico: "⚔️", texto: `Derrotar: ${D.criaturas[o.especie].nome}`, tem: Math.min(o.qtd, reg?.derrotas?.[o.especie] || 0), qtd: o.qtd };
    return { ico: "🐾", texto: `Levar: ${D.criaturas[o.especie].nome}`, tem: Math.min(o.qtd, todos.filter((c) => c.especie === o.especie).length), qtd: o.qtd };
  }
  abaMissoes(esq, dir) {
    const M = this.D.missoes, y = this.estado.yanjiro, por = { pendentes: [], bloqueadas: [], concluidas: [] };
    for (const m of M.missoes) por[this.grupo(m)].push(m);
    this.titulo(esq, "Missões", `⭐ ${nomeHeroi()} · Nível ${y.nivel} · XP ${y.xp - y.xp_nivel}/${y.xp_proximo - y.xp_nivel}`);
    const f = document.createElement("div");
    f.className = "filtros";
    for (const [k, n] of [["pendentes", "Pendentes"], ["bloqueadas", "A desbloquear"], ["concluidas", "Concluídas"]]) {
      const b = document.createElement("button");
      b.type = "button"; b.className = k === this.filtro ? "sel" : ""; b.innerHTML = `${n} <b>${por[k].length}</b>`;
      b.onclick = () => { this.filtro = k; this.som.tocar("fala", 0.6); this.montar(); };
      f.appendChild(b);
    }
    esq.appendChild(f);
    const ico = { pendentes: "📜", bloqueadas: "🔒", concluidas: "✅" }[this.filtro];
    const itens = por[this.filtro].map((m) => ({ id: m.id, titulo: m.titulo, sub: m.vila, ico: this.filtro === "bloqueadas" && this.livre(m) ? "❗" : ico, classe: this.filtro }))
      .sort((a, b) => (b.ico === "❗") - (a.ico === "❗")); // as que já dá para pegar vêm primeiro
    const id = this.escolha(itens);
    this.linhas(esq, itens, id, { pendentes: `Nenhuma missão agora. Converse com os moradores das vilas (${this.tecla("E")}): quem tem missão tem um "!" em cima da cabeça.`,
      bloqueadas: "Você já encontrou todas as missões que existem por enquanto!", concluidas: "As missões que você terminar ficam guardadas aqui." }[this.filtro]);
    const m = M.missoes.find((x) => x.id === id);
    if (!m) { dir.innerHTML = `<div class="rabisco">✒️</div>`; return; }
    const reg = this.estado.missoes[m.id], quem = M.npcs[m.entrega || m.npc], dono = M.npcs[m.npc];
    this.titulo(dir, m.titulo, m.vila);
    const cx = document.createElement("div");
    cx.className = "corpo";
    dir.appendChild(cx);
    const premio = [m.recompensa.xp ? `${m.recompensa.xp} XP` : "", ...Object.entries({ ...m.recompensa.itens, ...m.visita?.itens }).map(([i, q]) => `${M.itens[i].nome}${M.itens[i].chave ? "" : ` x${q}`}`)].filter(Boolean);
    if (this.filtro === "bloqueadas") {
      const antes = !this.livre(m) ? M.missoes.find((x) => x.id === m.requer) : null;
      cx.innerHTML = `<div class="pessoa"><canvas width="84" height="120"></canvas><p><b>${dono.nome}</b><br>${m.vila}</p></div>
        <h4>Como desbloquear</h4><p>${antes ? `Primeiro termine a missão <b>${antes.titulo}</b> (${antes.vila}). Depois volte e fale com: ${dono.nome}.` : `Já está esperando por você! Vá até ${m.vila} e fale com: <b>${dono.nome}</b>.`}</p>`;
      this.desenharRetrato(cx.querySelector("canvas"), dono.visual);
      return;
    }
    const feita = this.filtro === "concluidas", espera = reg.estado === "esperando";
    const obj = m.objetivos.map((o) => { const r = this.objetivo(o, reg); if (feita || espera) r.tem = r.qtd; return `<li class="${r.tem >= r.qtd ? "ok" : ""}"><span>${r.ico} ${r.texto}</span><b>${r.tem}/${r.qtd}</b><i style="--v:${(100 * r.tem) / r.qtd}%"></i></li>`; }).join("");
    cx.innerHTML = `<p>${m.resumo}</p><ul class="objetivos">${obj}</ul>
      ${espera ? `<p class="destaque">${M.npcs[m.visita.npc].nome} vai te procurar quando terminar o estudo. Continue explorando!</p>` : feita ? `<p class="fala">“${comNome(m.fim[0])}”<br><small>${quem.nome}, ${quem.vila}</small></p>` : `<p class="destaque">Entregar para: <b>${quem.nome}</b> (${quem.vila})</p>`}
      <p class="premio">🎁 ${premio.join(" · ")}</p>${feita ? `<span class="carimbo">Concluída</span>` : ""}`;
  }

  // ---------- itens ----------
  iconeItem(info) { return info.cor ? `<i class="essencia" style="--c:${info.cor}"></i>` : info.icone; }
  abaItens(esq, dir) {
    const M = this.D.missoes, X = this.D.diario, tem = Object.entries(this.estado.itens || {}).filter(([i]) => M.itens[i]);
    this.titulo(esq, "Itens", `${tem.length} de ${Object.keys(M.itens).length} tipos encontrados`);
    const itens = tem.map(([i, q]) => ({ id: i, titulo: M.itens[i].nome, sub: M.itens[i].chave ? "item especial" : `quantidade: ${q}`, ico: this.iconeItem(M.itens[i]) }));
    const id = this.escolha(itens);
    this.linhas(esq, itens, id, "Ainda não tem nada aqui. As missões das vilas dão itens.");
    if (!id) { dir.innerHTML = `<div class="rabisco">🎒</div>`; return; }
    const info = M.itens[id], fontes = M.missoes.filter((m) => m.recompensa.itens?.[id] || m.visita?.itens?.[id] || (id === "camera" && m.da_camera));
    this.titulo(dir, info.nome, info.chave ? "Item especial" : `Você tem ${this.estado.itens[id]}`);
    const cx = document.createElement("div");
    cx.className = "corpo";
    const nota = X.itens[id] || (id.startsWith("essencia") ? X.essencia : "");
    cx.innerHTML = `<div class="vitrine"><span>${this.iconeItem(info)}</span></div><p>${info.desc}</p>${nota ? `<p class="fala">${nota}</p>` : ""}
      <h4>Onde se consegue</h4><ul class="fontes">${fontes.map((m) => `<li>${this.grupo(m) === "concluidas" ? "✅" : "•"} ${m.titulo} <small>(${m.vila})</small></li>`).join("")}</ul>`;
    dir.appendChild(cx);
    if (info.usar === "criatura") {
      cx.insertAdjacentHTML("beforeend", "<h4>Usar em</h4>");
      const box = document.createElement("div");
      box.className = "usar-em";
      this.estado.time.forEach((c, i) => {
        this.botao(box, `${c.nome} ${c.hp}/${c.hp_max}`, async () => { const e = await this.aoUsar(id, i); if (e) { this.estado = e; this.montar(); } }).disabled = c.hp >= c.hp_max;
      });
      cx.appendChild(box);
    }
  }

  // ---------- o diário do próprio Yanjiro ----------
  abaYanjiro(esq, dir) {
    const P = this.D.diario.paginas, novas = new Set(this.novas()), minhas = this.estado.paginas.map((id) => P.find((p) => p.id === id)).filter(Boolean);
    this.titulo(esq, `Diário do ${nomeHeroi()}`, `${minhas.length} de ${P.length} páginas escritas`);
    const itens = minhas.map((p, i) => ({ id: p.id, titulo: p.titulo, sub: `página ${i + 1}`, ico: novas.has(p.id) ? "🆕" : "✒️" })).reverse(); // a mais nova em cima
    const id = this.escolha(itens);
    this.linhas(esq, itens, id, "");
    const p = P.find((x) => x.id === id);
    if (!p) return;
    if (novas.has(id)) localStorage.setItem("rpg-paginas-lidas", JSON.stringify([...this.lidas(), id]));
    this.titulo(dir, p.titulo);
    dir.insertAdjacentHTML("beforeend", `<div class="corpo manuscrito">${p.texto.split(/(?<=[.!?]) /).map((f, i) => `<span style="--q:${i}">${f} </span>`).join("")}<p class="assina">${nomeHeroi()}</p></div>`);
  }

  // ---------- anotações do jogador ----------
  fecharEditor() {
    $("nota-editor").classList.add("oculto"); document.activeElement?.blur();
    const lugar = this.anotarDepois; this.anotarDepois = null;
    if (lugar) this.aoLer?.(lugar, this.novosNoMural(lugar));
  }
  trocarNotas(l) { this.notas = l; this.aoMudarNotas?.(l); }
  // só ler o bilhete do mural, sem risco de mudar nada (tecla L); devolve false se o mural está vazio
  abrirLeitor(lugar) {
    const todos = this.notas.filter((x) => x.lugar === lugar);
    if (!todos.length) return false;
    this.lido = lugar;
    const novos = new Set(this.novosNoMural(lugar)), amigos = this.dosAmigos(lugar), meus = todos.filter((n) => this.minha(n));
    let primeiroNovo = null;
    $("leitor-onde").textContent = `📌 Mural: ${lugar}`;
    const faz = (tag, className, textContent) => Object.assign(document.createElement(tag), { className, textContent });
    $("leitor-rolo").replaceChildren(...todos.map((n) => { // o primeiro bilhete e, embaixo, as respostas dos outros
      const a = document.createElement("article"), quem = nomeDe(n.autor);
      a.append(faz("h2", "", n.titulo), faz("div", "leitor-texto", n.texto));
      if (quem) a.append(faz("p", "assina-nota", quem));
      if (novos.has(n)) primeiroNovo ??= a;
      const minha = this.minha(n);
      if ((minha ? meus : amigos).length > 1) { // conversa comprida: cada bilhete tem o seu botão
        const p = faz("div", "no-bilhete", "");
        this.botao(p, minha ? "Editar" : `Responder ao ${quem}`, () => { if (!minha) return this.responderLido(n); this.fecharLeitor(false); this.abrirEditor(n); });
        a.append(p);
      }
      return a;
    }));
    $("leitor-responder").classList.toggle("oculto", !amigos.length);
    if (amigos.length) $("leitor-responder").querySelector("span").textContent = `Responder ao ${nomeDe(amigos.at(-1).autor)}`; // o último que um amigo deixou
    $("leitor-editar").classList.toggle("oculto", !this.meuBilhete(lugar)); // quem ainda não tem bilhete aqui só responde
    $("leitor-fechar").querySelector("small").textContent = `(${this.tecla("L")} ou Esc)`; $("leitor-editar").querySelector("small").textContent = `(${this.tecla("E")})`;
    $("nota-leitor").classList.remove("oculto");
    const rolo = $("leitor-rolo");
    rolo.scrollTop = 0; rolo.focus({ preventScroll: true }); // as setas rolam o texto
    const abre = primeiroNovo ?? rolo.lastChild; // abre no primeiro que ele não leu; se já leu tudo, no mais recente
    if (abre !== rolo.firstChild) rolo.scrollTop = abre.getBoundingClientRect().top - rolo.getBoundingClientRect().top;
    this.som.tocar("pagina", 0.7);
    return true;
  }
  fecharLeitor(anota = true) {
    $("nota-leitor").classList.add("oculto"); document.activeElement?.blur();
    if (anota) this.aoLer?.(this.lido, this.novosNoMural(this.lido)); // terminou de ler: ele registra os bilhetes dos amigos
  }
  editarLido() { if (!this.meuBilhete(this.lido) && this.dosAmigos(this.lido).length) return this.responderLido(); this.fecharLeitor(false); this.abrirEditor(null, this.lido); }
  // responde o bilhete n (ou o último que um amigo deixou); depois de escrever, ele ainda anota no diário o que leu
  responderLido(n = this.dosAmigos(this.lido).at(-1)) { if (!n) return; this.fecharLeitor(false); this.responder(n); this.anotarDepois = n.lugar; }
  responder(n) { this.abrirEditor(null, n.lugar, `Resposta para o ${nomeDe(n.autor)}`, n.id); }
  // para quem é a resposta: um botão por amigo com bilhete neste mural. Trocar o amigo troca o bilhete respondido (o último dele) e o título, se o jogador não mexeu nele
  escolherPara() {
    const cx = $("nota-para"), original = this.notas.find((x) => x.id === this.responde), ultimos = new Map(this.responde === null ? [] : this.dosAmigos(this.lugar).map((x) => [x.autor, x]));
    if (original && ultimos.has(original.autor)) ultimos.set(original.autor, original); // o bilhete em que ele clicou continua sendo o dele
    cx.classList.toggle("oculto", !ultimos.size);
    cx.replaceChildren(Object.assign(document.createElement("span"), { textContent: "Para:" }));
    const titulo = (x) => `Resposta para o ${nomeDe(x.autor)}`, marcar = () => { for (const b of cx.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.id === String(this.responde)); };
    for (const x of ultimos.values()) {
      this.botao(cx, nomeDe(x.autor), () => {
        const antes = this.notas.find((y) => y.id === this.responde), t = $("nota-titulo");
        if (!t.value.trim() || (antes && t.value === titulo(antes))) t.value = titulo(x);
        this.responde = x.id; marcar(); $("nota-texto").focus();
      }).dataset.id = x.id;
    }
    marcar();
  }
  dosAmigos(lugar) { return this.notas.filter((n) => n.lugar === lugar && !this.minha(n)); }

  // cada personagem tem o seu bilhete em cada mural, fora as respostas ("responde"); os de antes da assinatura são de quem os guardar de novo
  meuBilhete(lugar) { const eu = heroiEscolhido(), l = this.notas.filter((x) => x.lugar === lugar && !("responde" in x)); return l.find((x) => x.autor === eu) ?? l.find((x) => !x.autor) ?? null; }
  minha(n) { return !nomeDe(n.autor) || n.autor === heroiEscolhido(); }

  // bilhetes de amigos que este personagem ainda não anotou no diário
  novosNoMural(lugar) { const eu = heroiEscolhido(); return this.notas.filter((n) => n.lugar === lugar && nomeDe(n.autor) && n.autor !== eu && !this.registroDe(n)); }
  registroDe(n) { const eu = heroiEscolhido(); return this.notas.find((x) => x.sobre === n.id && x.autor === eu); }
  // vira uma página com a foto do bilhete; o texto só conta o que aconteceu, e o comentário é o jogador quem escreve
  async registrarBilhete(n, foto) {
    const autor = heroiEscolhido(), quem = nomeDe(n.autor), aQuem = this.notas.find((x) => x.id === n.responde)?.autor;
    const respondeu = aQuem ? aQuem === autor : this.notas.some((x) => x.lugar === n.lugar && x.autor === autor && x.id < n.id);
    const texto = `${quem} ${respondeu ? "respondeu" : nomeDe(aQuem) && aQuem !== n.autor ? `respondeu ao ${nomeDe(aQuem)}` : "deixou um bilhete"} no mural: ${n.lugar}.${foto ? "\nTirei uma foto para guardar." : ""}`;
    this.trocarNotas((await this.api.anotacoes({ salvar: { titulo: `Bilhete do ${quem}`, texto, autor, sobre: n.id, ...(foto ? { foto } : {}) } })).anotacoes);
    this.sel.notas = this.registroDe(n)?.id;
  }

  // foto de um fóssil: vira uma página nas anotações de quem fotografou, com a foto colada (uma por fóssil).
  // O texto só diz o que o jogo sabe; o comentário é o jogador quem escreve. Devolve quantas páginas novas.
  async registrarFosseis(alvos, tela, fosseis, regiao) {
    const autor = heroiEscolhido(), novos = alvos.map((a) => +a.split(":")[1]).filter((i) => fosseis[i] && !this.notas.some((n) => n.fossil === i && n.autor === autor));
    for (const i of novos) {
      const { tipo, enterrado } = fosseis[i], parte = PARTES[tipo] || tipo;
      const texto = `${regiao ? `Lugar: ${regiao}.\n` : ""}Parte encontrada: ${parte}.\n${enterrado ? "Ainda está meio enterrado na areia." : "Está à mostra, em cima da areia."}`;
      this.trocarNotas((await this.api.anotacoes({ salvar: { titulo: `Fóssil gigante: ${parte}`, texto, autor, fossil: i, foto: tela } })).anotacoes);
      this.sel.notas = this.notas.find((n) => n.fossil === i && n.autor === autor)?.id; // o diário já abre nela
    }
    return novos.length;
  }

  // lugar: o mural onde o bilhete vai ficar (se ele já tem um lá, abre esse); titulo: já começa preenchido; responde: o id do bilhete respondido
  abrirEditor(n = null, lugar = n?.lugar ?? null, titulo = "", responde = null) {
    n ??= lugar && responde === null ? this.meuBilhete(lugar) : null;
    this.nota = n?.id ?? null; this.lugar = lugar; this.responde = responde;
    $("nota-onde").textContent = lugar ? `📌 Mural: ${lugar}` : ""; $("nota-onde").classList.toggle("oculto", !lugar);
    const ar = $("nota-arrancar"); delete ar.dataset.certeza; ar.textContent = "Arrancar"; ar.classList.toggle("oculto", !(lugar && n));
    $("nota-guardar").textContent = lugar ? "Pregar no mural" : "Guardar";
    $("nota-titulo").value = n?.titulo || titulo; $("nota-texto").value = n?.texto || "";
    this.escolherPara();
    $("nota-editor").classList.remove("oculto");
    (n || titulo ? $("nota-texto") : $("nota-titulo")).focus();
  }
  async guardarNota() {
    try {
      const antes = new Set(this.notas.map((n) => n.id));
      const escrito = { titulo: $("nota-titulo").value, texto: $("nota-texto").value, autor: heroiEscolhido(), ...(this.lugar ? { lugar: this.lugar } : {}) }, resposta = this.responde !== null;
      if (resposta && !escrito.texto.trim()) throw new Error("Escreva a resposta antes de pregar no mural.");
      const r = await this.api.anotacoes(resposta ? { responder: { ...escrito, responde: this.responde } } : { salvar: { ...escrito, id: this.nota } });
      if (resposta && !r.anotacoes.some((n) => !antes.has(n.id))) throw new Error("O jogo ainda está na versão antiga. Copie o texto, feche e abra o jogo de novo."); // servidor aberto antes da atualização
      const para = resposta && nomeDe(this.notas.find((n) => n.id === this.responde)?.autor);
      this.trocarNotas(r.anotacoes);
      this.sel.notas = this.nota ?? this.notas.find((n) => !antes.has(n.id))?.id;
      this.fecharEditor(); this.som.tocar("escrever", 0.9);
      if (this.aberto) this.montar(); else if (para) this.avisar(`Resposta pregada no mural! ${para} vai ver quando ler.`); else this.avisar(`Bilhete pregado no mural! Ele também fica guardado no diário do ${nomeHeroi()}.`);
    } catch (e) { this.avisar(e.message); }
  }

  async colarFoto(cx, codigo) {
    const p = Object.assign(document.createElement("div"), { className: "foto-colada" });
    cx.prepend(p);
    this.album ??= new Map();
    try { if (!this.album.get(codigo)) this.album.set(codigo, (await this.api.anotacoes({ ver_foto: codigo })).foto); } catch {}
    const foto = this.album.get(codigo);
    if (foto?.startsWith("data:image/jpeg;base64,")) p.append(Object.assign(new Image(), { src: foto, alt: "Foto colada no diário" }));
    else p.append(Object.assign(document.createElement("small"), { textContent: "A foto ficou no aparelho onde foi tirada." }));
  }
  botaoResposta(el, n, classe = "") { // quem já respondeu esse bilhete vai para a resposta
    const feita = this.notas.find((x) => x.responde === n.id && x.autor === heroiEscolhido());
    this.botao(el, feita ? "Ver resposta" : "Responder", () => { if (!feita) return this.responder(n); this.sel.notas = feita.id; this.som.tocar("fala", 0.6); this.montar(); }, classe);
  }
  abaNotas(esq, dir) {
    const minhas = this.notas.filter((n) => this.minha(n)); // cada personagem só tem as dele; as dos amigos ficam nos murais
    this.titulo(esq, `Anotações do ${nomeHeroi()}`, minhas.length === 1 ? "1 anotação" : `${minhas.length} anotações`);
    this.botao(esq, "＋ Nova anotação", () => this.abrirEditor(), "principal");
    const itens = minhas.map((n) => ({ id: n.id, titulo: esc(n.titulo), sub: esc([n.lugar, n.data].filter(Boolean).join(" · ")), ico: n.lugar ? "📌" : n.foto || "fossil" in n ? "📷" : n.sobre ? "💬" : "📝" })).reverse();
    const id = this.escolha(itens);
    this.linhas(esq, itens, id, "Este espaço é todo seu: planos, dicas, lugares para voltar... Cada região também tem um mural para você deixar um bilhete, e a foto de um fóssil vira uma página aqui.");
    const n = minhas.find((x) => x.id === id);
    if (!n) { dir.innerHTML = `<div class="rabisco">📝</div>`; return; }
    this.titulo(dir, esc(n.titulo), esc(n.lugar ? `📌 No mural: ${n.lugar} · ${n.data}` : n.data));
    const quem = nomeDe(n.autor);
    const cx = document.createElement("div");
    cx.className = "corpo nota"; cx.textContent = n.texto;
    if (quem) cx.append(Object.assign(document.createElement("p"), { className: "assina-nota", textContent: quem }));
    if (n.foto) this.colarFoto(cx, n.foto);
    for (const o of n.lugar ? new Map(this.dosAmigos(n.lugar).map((x) => [x.autor, x])).values() : []) { // o último bilhete de cada amigo fica no mural; aqui dá para comentar ou responder
      const r = Object.assign(document.createElement("div"), { className: "resposta destaque" });
      r.append(Object.assign(document.createElement("span"), { textContent: `💬 ${nomeDe(o.autor)} também deixou um bilhete neste mural.` }));
      this.botao(r, "Comentar", () => { const r = this.registroDe(o); r ? this.abrirEditor(r) : this.abrirEditor(null, null, `Sobre o bilhete do ${nomeDe(o.autor)}`); });
      if (n.responde !== o.id) this.botaoResposta(r, o); // esta página já é a resposta
      cx.append(r);
    }
    const pe = document.createElement("div");
    pe.className = "pe";
    const lido = this.notas.find((x) => x.id === n.sobre && x.lugar); // a página é o registro do bilhete de um amigo
    if (lido) this.botaoResposta(pe, lido, "principal");
    this.botao(pe, "Editar", () => this.abrirEditor(n));
    const ap = this.botao(pe, "Apagar", async () => {
      if (!ap.dataset.certeza) { ap.dataset.certeza = 1; ap.textContent = "Apagar mesmo?"; return; }
      try { this.trocarNotas((await this.api.anotacoes({ apagar: n.id })).anotacoes); this.som.tocar("pagina", 0.7); this.montar(); } catch (e) { this.avisar(e.message); }
    });
    dir.append(cx, pe);
  }
}
