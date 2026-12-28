// Motor do jogo rodando no próprio aparelho (versão do celular / APK / site).
//
// É a mesma lógica do servidor em Python (servidor/jogo.py, batalha.py e criatura.py),
// traduzida para JavaScript, para o jogo funcionar sem o computador ligado e até sem
// internet. O save fica guardado no aparelho (localStorage).
//
// IMPORTANTE: ao mudar uma regra no Python, mude aqui também (e vice-versa).

import { MAX_ANOTACOES, autorValido, fossilValido, limpar } from "./progresso.js";

const CHAVE_SAVE = "rpg-save";
const CHAVE_FOTO = "rpg-foto-"; // as fotos coladas no diário, uma por chave (fora do save, que é gravado a cada passo)
const NIVEL_MAX = 100;
const TAMANHO_TIME = 6;
const MAX_LOTE = 24;
const INICIAIS = ["brasito", "gotalim", "brotinho"];
const DIRECOES = {
  cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0],
  "cima-esquerda": [-1, -1], "cima-direita": [1, -1], "baixo-esquerda": [-1, 1], "baixo-direita": [1, 1],
};

class ErroJogo extends Error {}
const ESPACO_FOTOS = 4e6; // letras: o aparelho guarda umas 5 milhões, e o resto fica livre para o progresso
function guardarFoto(foto) { // devolve o código dela (null se não couber)
  let usado = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i), v = localStorage.getItem(k);
    if (v === foto && k.startsWith(CHAVE_FOTO)) return k.slice(CHAVE_FOTO.length); // o mesmo bilhete, anotado por outro personagem: a foto é uma só
    usado += k.length + v.length;
  }
  if (usado + foto.length > ESPACO_FOTOS) return null;
  const codigo = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
  try { localStorage.setItem(CHAVE_FOTO + codigo, foto); return codigo; } catch { return null; }
}
const randint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)];
const copia = (o) => JSON.parse(JSON.stringify(o));

export class Motor {
  static async carregar(base = "") {
    const ler = async (nome) => (await fetch(`${base}dados/${nome}${nome === "versao.json" ? `?t=${Date.now()}` : ""}`, { cache: "no-cache" })).json();
    const [criaturas, golpes, tipos, mapa, versao, missoes, diario] = await Promise.all(
      ["criaturas.json", "golpes.json", "tipos.json", "mapa.json", "versao.json", "missoes.json", "diario.json"].map(ler));
    return new Motor({ criaturas, golpes, tipos, mapa, versao, missoes, diario });
  }

  constructor(d) {
    this.C = d.criaturas; this.G = d.golpes; this.T = d.tipos; this.M = d.mapa; this.V = d.versao; this.MS = d.missoes; this.DI = d.diario;
    try { this.estado = JSON.parse(localStorage.getItem(CHAVE_SAVE)); } catch { this.estado = null; }
    if (this.estado) { this.preparar(); this.ajustarAoMapa(); }
  }

  // ---------- Mapa ----------
  terrenoEm(x, y) {
    if (!(x >= 0 && x < this.M.largura && y >= 0 && y < this.M.altura)) return null;
    return this.M.terrenos[this.M.linhas[y][x]];
  }
  livre(x, y) { const t = this.terrenoEm(x, y); return !!t && !t.bloqueia; }
  podeAndar(x, y, dx, dy) {
    if (!this.livre(x + dx, y + dy)) return false;
    return dx === 0 || dy === 0 || (this.livre(x + dx, y) && this.livre(x, y + dy));
  }
  ajustarAoMapa() { // se o mapa mudou desde o save, o jogador volta para a vila (as criaturas ficam todas)
    const j = this.estado.jogador, t = this.terrenoEm(j.x, j.y);
    if (j.mapa !== this.M.versao || !t || t.bloqueia) {
      [j.x, j.y] = this.M.inicio;
      j.mapa = this.M.versao;
      this.salvar();
    }
  }
  salvar() { this.escreverPaginas(); localStorage.setItem(CHAVE_SAVE, JSON.stringify(this.estado)); }

  // ---------- Criaturas ----------
  nome(c) { return this.C[c.especie].nome; }
  status(c) {
    const base = this.C[c.especie].base, n = c.nivel, s = {};
    for (const k of ["ataque", "defesa", "velocidade"]) s[k] = Math.floor((base[k] * 2 * n) / 100) + 5;
    s.hp_max = Math.floor((base.hp * 2 * n) / 100) + n + 10;
    return s;
  }
  xpParaNivel(n) { return n ** 3; }
  novaCriatura(especie, nivel) {
    const golpes = [];
    for (const [n, g] of this.C[especie].aprende) if (n <= nivel && !golpes.includes(g)) golpes.push(g);
    const c = { especie, nivel, xp: this.xpParaNivel(nivel), golpes: golpes.slice(-4) };
    c.hp = this.status(c).hp_max;
    return c;
  }
  curar(c) { c.hp = this.status(c).hp_max; }
  aprender(c, g) {
    if (c.golpes.includes(g)) return [];
    const novo = this.G[g];
    if (c.golpes.length < 4) { c.golpes.push(g); return [`${this.nome(c)} aprendeu ${novo.nome}!`]; }
    const fraco = c.golpes.reduce((a, b) => (this.G[b].poder < this.G[a].poder ? b : a));
    if (novo.poder <= this.G[fraco].poder) return [];
    c.golpes[c.golpes.indexOf(fraco)] = g;
    return [`${this.nome(c)} esqueceu ${this.G[fraco].nome} e aprendeu ${novo.nome}!`];
  }
  aprenderNoNivel(c) {
    return this.C[c.especie].aprende.filter(([n]) => n === c.nivel).flatMap(([, g]) => this.aprender(c, g));
  }
  aprenderDaEvolucao(c, antes) { // quem evolui depois do nível mínimo não perde os golpes novos da evolução
    const conhecidos = new Set(this.C[antes].aprende.map(([, g]) => g));
    return this.C[c.especie].aprende.filter(([n, g]) => n <= c.nivel && !conhecidos.has(g)).flatMap(([, g]) => this.aprender(c, g));
  }
  verificarEvolucao(c, terreno) {
    for (const evo of this.C[c.especie].evolucoes || []) {
      if (c.nivel < evo.nivel || (evo.terreno && evo.terreno !== terreno)) continue;
      const antes = c.especie, antigo = this.nome(c), hpAntigo = this.status(c).hp_max;
      c.especie = evo.para;
      c.hp += this.status(c).hp_max - hpAntigo;
      return [`O quê?! ${antigo} está evoluindo...`, `${antigo} evoluiu para ${this.nome(c)}!`, ...this.aprenderNoNivel(c), ...this.aprenderDaEvolucao(c, antes)];
    }
    return [];
  }
  ganharXp(c, qtd, terreno) {
    const log = [`${this.nome(c)} ganhou ${qtd} de XP.`];
    c.xp += qtd;
    while (c.nivel < NIVEL_MAX && c.xp >= this.xpParaNivel(c.nivel + 1)) {
      const hpAntigo = this.status(c).hp_max;
      c.nivel++;
      c.hp += this.status(c).hp_max - hpAntigo;
      log.push(`${this.nome(c)} subiu para o nível ${c.nivel}!`, ...this.aprenderNoNivel(c));
    }
    return log.concat(this.verificarEvolucao(c, terreno));
  }
  publica(c) {
    const info = this.C[c.especie];
    return {
      ...c, ...this.status(c), nome: info.nome, tipo: info.tipo,
      xp_nivel: this.xpParaNivel(c.nivel), xp_proximo: this.xpParaNivel(c.nivel + 1),
      golpes: c.golpes.map((g) => ({ id: g, ...this.G[g] })),
    };
  }
  publico() {
    const e = this.estado;
    if (!e) return null;
    const j = e.jogador, b = e.batalha;
    return copia({
      jogador: j, terreno: this.terrenoEm(j.x, j.y).nome,
      time: e.time.map((c) => this.publica(c)), caixa: e.caixa.map((c) => this.publica(c)),
      batalha: b ? { ...b, inimigo: this.publica(b.inimigo) } : null,
      ...this.publicoMissoes(),
    });
  }
  exigirJogo() { if (!this.estado) throw new ErroJogo("Nenhum jogo iniciado."); }

  // ---------- Rotas (as mesmas do servidor) ----------
  rota_dados() {
    return copia({ criaturas: this.C, golpes: this.G, tipos: this.T, mapa: this.M, iniciais: INICIAIS, missoes: this.MS, diario: this.DI, versao: this.V.versao });
  }
  rota_versao() { return copia(this.V); }
  rota_estado() { return { estado: this.publico() }; }

  rota_progresso() { this.exigirJogo(); return { progresso: copia(this.estado) }; } // para guardar num arquivo
  rota_carregar({ progresso }) { // troca pelo progresso de um arquivo, depois de conferir tudo
    const novo = limpar(progresso, this);
    this.estado = novo;
    this.preparar(); this.ajustarAoMapa(); this.salvar();
    return { estado: this.publico() };
  }

  rota_novo_jogo({ inicial }) {
    if (!INICIAIS.includes(inicial)) throw new ErroJogo("Criatura inicial inválida.");
    const [x, y] = this.M.inicio;
    this.estado = { jogador: { x, y, mapa: this.M.versao }, time: [this.novaCriatura(inicial, 5)], caixa: [], batalha: null };
    this.preparar();
    this.salvar();
    return { estado: this.publico() };
  }

  rota_mover({ direcoes }) {
    this.exigirJogo();
    if (!Array.isArray(direcoes)) throw new ErroJogo("🔄 O jogo foi atualizado! Recarregue a página para continuar jogando.");
    if (this.estado.batalha) throw new ErroJogo("Você está em batalha!");
    if (!(direcoes.length > 0 && direcoes.length <= MAX_LOTE) || direcoes.some((d) => !DIRECOES[d])) throw new ErroJogo("Direção inválida.");
    const j = this.estado.jogador, eventos = [];
    let andou = 0;
    for (const d of direcoes) {
      const [dx, dy] = DIRECOES[d];
      if (!this.podeAndar(j.x, j.y, dx, dy)) break;
      j.x += dx; j.y += dy; andou++;
      if (this.terrenoEm(j.x, j.y).nome === "centro de cura") {
        for (const c of this.estado.time) this.curar(c);
        if (!eventos.includes("Suas criaturas foram totalmente curadas!")) eventos.push("Suas criaturas foram totalmente curadas!");
      }
      eventos.push(...this.contarVisita());
      this.marcarLugar();
    }
    if (!andou) return { estado: this.publico(), eventos, moveu: false };
    const visita = this.contarPassos(andou);
    this.salvar();
    return { estado: this.publico(), eventos, moveu: true, visita };
  }

  rota_encontro({ especie, x, y }) {
    this.exigirJogo();
    if (this.estado.batalha) throw new ErroJogo("Você já está em batalha!");
    x = parseInt(x); y = parseInt(y);
    if (Number.isNaN(x) || Number.isNaN(y)) throw new ErroJogo("Lugar inválido.");
    const j = this.estado.jogador;
    if (Math.max(Math.abs(x - j.x), Math.abs(y - j.y)) > 1) throw new ErroJogo("A criatura está longe demais.");
    const t = this.terrenoEm(x, y), enc = t ? this.M.encontros[t.nome] : null;
    let entrada = enc ? enc.criaturas.find((c) => c.especie === especie) : null;
    if (entrada?.perto_agua) {
      let perto = false;
      for (let dy = -3; dy <= 3 && !perto; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (["agua", "lago fundo"].includes(this.terrenoEm(x + dx, y + dy)?.nome)) { perto = true; break; }
      }
      if (!perto) entrada = null; // (ex.: o Gotalim no campo só vive perto de lagos e rios)
    }
    if (!entrada && t) entrada = this.encontroDeMissao(especie, t.nome);
    if (!entrada) throw new ErroJogo("Essa criatura não vive aqui.");
    if (!this.estado.time.some((c) => c.hp > 0)) throw new ErroJogo("Seu time está sem forças! Vá a um centro de cura.");
    const eventos = this.iniciarBatalha(entrada.especie, randint(entrada.min, entrada.max), t.nome);
    this.salvar();
    return { estado: this.publico(), eventos };
  }

  rota_batalha(req) {
    this.exigirJogo();
    const log = this.executar(req);
    this.salvar();
    return { estado: this.publico(), log: copia(log) };
  }

  rota_lider({ indice }) {
    this.exigirJogo();
    if (this.estado.batalha) throw new ErroJogo("Não dá para reorganizar o time em batalha.");
    const time = this.estado.time, i = parseInt(indice);
    if (!(i >= 0 && i < time.length)) throw new ErroJogo("Criatura inválida.");
    const [c] = time.splice(i, 1);
    time.unshift(c);
    this.salvar();
    return { estado: this.publico(), eventos: [`${this.nome(c)} agora lidera o time!`] };
  }

  rota_bolsa(req) { // Bolsa Dimensional (no save continua se chamando "caixa")
    this.exigirJogo();
    if (this.estado.batalha) throw new ErroJogo("A bolsa dimensional não abre no meio da batalha.");
    const { time, caixa: bolsa } = this.estado;
    const indice = (v, lista) => {
      const i = parseInt(v);
      if (!(i >= 0 && i < lista.length)) throw new ErroJogo("Criatura inválida.");
      return i;
    };
    let evento;
    if ("guardar" in req) {
      const j = indice(req.guardar, time);
      if (time.length <= 1) throw new ErroJogo("Você precisa ficar com pelo menos uma criatura no time.");
      const [c] = time.splice(j, 1);
      bolsa.push(c);
      evento = `${this.nome(c)} entrou na bolsa dimensional.`;
    } else if (req.time !== undefined && req.time !== null) {
      const i = indice(req.bolsa, bolsa), j = indice(req.time, time);
      [bolsa[i], time[j]] = [time[j], bolsa[i]];
      evento = `${this.nome(time[j])} saiu da bolsa e ${this.nome(bolsa[i])} entrou no lugar.`;
    } else {
      const i = indice(req.bolsa, bolsa);
      if (time.length >= TAMANHO_TIME) throw new ErroJogo("O time já tem 6 criaturas: escolha uma para trocar.");
      const [c] = bolsa.splice(i, 1);
      time.push(c);
      evento = `${this.nome(c)} saiu da bolsa dimensional e entrou no time!`;
    }
    this.salvar();
    return { estado: this.publico(), eventos: [evento] };
  }

  // ---------- Beta 3.0: missões, câmera, itens e nível do Yanjiro (igual ao servidor/missoes.py) ----------
  preparar() {
    const e = this.estado;
    e.missoes ??= {}; e.itens ??= {}; e.yanjiro ??= { xp: 0 }; e.conversas ??= {};
    if (!e.lugares) { // saves antigos: quem já fez missão numa vila já esteve lá e no bioma em volta
      e.lugares = [];
      for (const m of this.MS.missoes) if (e.missoes[m.id]) this.marcarLugar(this.MS.npcs[m.npc]);
    }
    e.paginas ??= []; e.anotacoes ??= [];
    this.marcarLugar(); this.escreverPaginas();
  }
  marcarLugar(j = this.estado.jogador) {
    const e = this.estado;
    for (const r of this.M.regioes)
      if (!e.lugares.includes(r.nome) && ((j.x - r.x) / r.rx) ** 2 + ((j.y - r.y) / r.ry) ** 2 < 1) e.lugares.push(r.nome);
  }
  escreverPaginas() { // o Yanjiro escreve sozinho: lugar novo, missão concluída ou nível
    const e = this.estado;
    for (const { id, quando: q } of this.DI.paginas) {
      if (!e.paginas.includes(id) && (q.inicio || e.lugares.includes(q.lugar) || (q.missao && e.missoes[q.missao]?.estado === "concluida")
        || (q.nivel && this.nivelYanjiro(e.yanjiro.xp) >= q.nivel))) e.paginas.push(id);
    }
  }
  rota_anotacoes(req) { // {} lista · {salvar: {id?, titulo, texto, autor?, lugar?, fossil?, sobre?, foto?}} · {responder: {responde, lugar, titulo, texto, autor}} · {apagar: id} · {ver_foto: código}
    this.exigirJogo();
    const e = this.estado, s = req.responder ?? req.salvar;
    if ("ver_foto" in req) return { foto: /^[0-9a-f]{16}$/.test(req.ver_foto) ? localStorage.getItem(CHAVE_FOTO + req.ver_foto) : null };
    if ("apagar" in req) for (const a of e.anotacoes) { if (a.id === req.apagar && a.foto && !e.anotacoes.some((x) => x !== a && x.foto === a.foto)) localStorage.removeItem(CHAVE_FOTO + a.foto); if (a.sobre === req.apagar) delete a.sobre; if (a.responde === req.apagar) a.responde = 0; }
    if ("apagar" in req) e.anotacoes = e.anotacoes.filter((a) => a.id !== req.apagar);
    else if ("salvar" in req || "responder" in req) {
      if (typeof s?.titulo !== "string" || typeof s.texto !== "string") throw new ErroJogo("Anotação inválida.");
      const titulo = s.titulo.trim().slice(0, 60), texto = s.texto.trim().slice(0, 3000);
      if (!titulo && !texto) throw new ErroJogo("Escreva alguma coisa antes de guardar.");
      const lugar = s.lugar ?? null, autor = autorValido(s.autor) ? s.autor : undefined, fossil = s.fossil ?? null; // cada mural guarda um bilhete de cada personagem
      if (lugar !== null && !(this.M.murais || []).some((m) => m.lugar === lugar)) throw new ErroJogo("Esse mural não existe.");
      if (fossil !== null) {
        if (!fossilValido(fossil, this)) throw new ErroJogo("Esse fóssil não existe.");
        if (e.anotacoes.some((x) => x.fossil === fossil && x.autor === autor)) return { anotacoes: copia(e.anotacoes) }; // já registrado: o que ele escreveu fica como está
      }
      const sobre = s.sobre ?? null; // o registro do bilhete de um amigo
      if (sobre !== null) {
        if (!e.anotacoes.some((x) => x.id === sobre)) throw new ErroJogo("Esse bilhete não está mais no mural.");
        if (e.anotacoes.some((x) => x.sobre === sobre && x.autor === autor)) return { anotacoes: copia(e.anotacoes) };
      }
      const responde = "responder" in req ? s.responde : null; // resposta é sempre um bilhete novo: o primeiro de cada um fica como está
      if (responde !== null && (!lugar || !e.anotacoes.some((x) => x.id === responde && x.lugar === lugar))) throw new ErroJogo("Esse bilhete não está mais no mural.");
      let a = responde !== null ? undefined : e.anotacoes.find((x) => x.id === s.id && (x.lugar ?? null) === lugar) ?? (lugar ? e.anotacoes.find((x) => x.lugar === lugar && x.autor === autor && !("responde" in x)) : undefined);
      if (!a) {
        if (e.anotacoes.length >= MAX_ANOTACOES) throw new ErroJogo("O diário está cheio! Apague uma anotação antiga primeiro.");
        a = { id: Math.max(0, ...e.anotacoes.map((x) => x.id)) + 1 };
        if (lugar) a.lugar = lugar;
        if (responde !== null) a.responde = responde;
        if (fossil !== null) a.fossil = fossil;
        if (sobre !== null) a.sobre = sobre;
        if (fossil !== null || sobre !== null) {
          if (typeof s.foto === "string" && s.foto.length <= 200000 && s.foto.startsWith("data:image/jpeg;base64,/9j/")) {
            const codigo = guardarFoto(s.foto);
            if (codigo) a.foto = codigo; // sem espaço no aparelho: fica só o texto
          }
        }
        e.anotacoes.push(a);
      }
      Object.assign(a, { titulo: titulo || "Sem título", texto });
      a.data ??= new Date().toLocaleDateString("pt-BR"); // editar não muda o dia em que foi escrita
      if (!("autor" in a) && autor) a.autor = autor; // quem escreveu primeiro continua assinando
    }
    if (Object.keys(req).length) this.salvar();
    return { anotacoes: copia(e.anotacoes) };
  }
  nivelYanjiro(xp) { return Math.floor(Math.sqrt(xp / 30)) + 1; }
  xpDoNivel(n) { return 30 * (n - 1) ** 2; }
  publicoMissoes() {
    const e = this.estado, xp = e.yanjiro.xp, n = this.nivelYanjiro(xp);
    return { missoes: e.missoes, itens: e.itens, paginas: e.paginas, yanjiro: { xp, nivel: n, xp_nivel: this.xpDoNivel(n), xp_proximo: this.xpDoNivel(n + 1) } };
  }
  nomeAlvo(alvo) {
    return this.MS.alvos[alvo] || this.C[alvo]?.nome || alvo;
  }
  quantas(especie) { return [...this.estado.time, ...this.estado.caixa].filter((c) => c.especie === especie).length; }
  podeEntregar(m) {
    const pedidas = {};
    for (const o of m.objetivos) if (o.tipo === "entregar") pedidas[o.especie] = o.qtd;
    const especies = Object.keys(pedidas);
    if (!especies.length) return true;
    if (especies.some((e) => this.quantas(e) < pedidas[e])) return false;
    const sobra = { ...pedidas };
    for (const c of this.estado.caixa) if (sobra[c.especie] > 0) sobra[c.especie]--;
    const tirarDoTime = Object.values(sobra).reduce((a, b) => a + b, 0);
    return this.estado.time.length - tirarDoTime >= 1;
  }
  feito(reg, o) { // um objetivo só (as criaturas para entregar contam as do time e as da bolsa)
    if (o.tipo === "foto") return (reg.fotos?.[o.alvo] || 0) >= o.qtd;
    if (o.tipo === "derrotar") return (reg.derrotas?.[o.especie] || 0) >= o.qtd;
    if (o.tipo === "visitar") return !!reg.visitas?.includes(o.lugar);
    return this.quantas(o.especie) >= o.qtd;
  }
  objetivosOk(m, reg) { return m.objetivos.every((o) => this.feito(reg, o)) && this.podeEntregar(m); }
  avisarPronta(m, reg, eventos, inicio = "Tudo pronto!") {
    if (!this.objetivosOk(m, reg)) return;
    const quem = this.MS.npcs[m.entrega || m.npc];
    eventos.push(`${inicio} Volte e fale com: ${quem.nome} (${quem.vila}).`);
  }
  ativas() { return this.MS.missoes.map((m) => [m, this.estado.missoes[m.id]]).filter(([, reg]) => reg?.estado === "ativa"); }
  contarDerrota(especie) { // uma criatura selvagem desmaiou
    const eventos = [];
    for (const [m, reg] of this.ativas()) for (const o of m.objetivos) {
      if (o.tipo !== "derrotar" || o.especie !== especie || this.feito(reg, o)) continue;
      const d = (reg.derrotas ??= {});
      d[especie] = (d[especie] || 0) + 1;
      eventos.push(`⚔️ ${m.titulo}: ${d[especie]}/${o.qtd}`);
      this.avisarPronta(m, reg, eventos);
    }
    return eventos;
  }
  contarVisita() { // missões de explorar: o jogador chegou no lugar? (as elipses das regiões do mapa)
    const j = this.estado.jogador, eventos = [];
    for (const [m, reg] of this.ativas()) for (const o of m.objetivos) {
      if (o.tipo !== "visitar" || this.feito(reg, o)) continue;
      if (this.M.regioes.some((r) => r.nome === o.lugar && ((j.x - r.x) / r.rx) ** 2 + ((j.y - r.y) / r.ry) ** 2 < 1)) {
        (reg.visitas ??= []).push(o.lugar);
        eventos.push(`🧭 Você encontrou: ${o.lugar}!`);
        this.avisarPronta(m, reg, eventos);
      }
    }
    return eventos;
  }
  progresso(m, reg) {
    return m.objetivos.map((o) => o.tipo === "foto"
      ? `📸 ${this.nomeAlvo(o.alvo)}: ${Math.min(o.qtd, reg.fotos?.[o.alvo] || 0)}/${o.qtd}`
      : o.tipo === "derrotar" ? `⚔️ Derrotar ${this.C[o.especie].nome}: ${Math.min(o.qtd, reg.derrotas?.[o.especie] || 0)}/${o.qtd}`
      : o.tipo === "visitar" ? `🧭 ${o.lugar}: ${this.feito(reg, o) ? "visitado ✓" : "ainda não visitado"}`
      : `🐾 ${this.C[o.especie].nome}: ${Math.min(o.qtd, this.quantas(o.especie))}/${o.qtd}`);
  }
  disponivel(m) {
    const ms = this.estado.missoes;
    if (ms[m.id]) return false;
    return !m.requer || ms[m.requer]?.estado === "concluida";
  }
  perto(npcId) {
    const npc = this.MS.npcs[npcId];
    if (!npc) throw new ErroJogo("Não tem ninguém aqui.");
    const j = this.estado.jogador;
    if (Math.max(Math.abs(j.x - npc.x), Math.abs(j.y - npc.y)) > 2) throw new ErroJogo("Chegue mais perto para conversar.");
    return npc;
  }
  ganhar(rec) {
    const e = this.estado, linhas = [], xp = rec.xp || 0;
    if (xp) {
      const antes = this.nivelYanjiro(e.yanjiro.xp);
      e.yanjiro.xp += xp;
      linhas.push(`+${xp} XP para o Yanjiro`);
      const depois = this.nivelYanjiro(e.yanjiro.xp);
      if (depois > antes) linhas.push(`⭐ Yanjiro subiu para o nível ${depois}!`);
    }
    for (const [item, q] of Object.entries(rec.itens || {})) {
      e.itens[item] = (e.itens[item] || 0) + q;
      linhas.push(`Ganhou: ${this.MS.itens[item].nome} x${q}`);
    }
    return linhas;
  }
  concluir(m) {
    const e = this.estado;
    for (const o of m.objetivos) {
      if (o.tipo !== "entregar") continue;
      let falta = o.qtd;
      for (const lista of [e.caixa, e.time]) {
        for (let i = lista.length - 1; falta && i >= 0; i--) {
          if (lista[i].especie === o.especie && !(lista === e.time && lista.length <= 1)) { lista.splice(i, 1); falta--; }
        }
      }
    }
    const linhas = [`✅ Missão concluída: ${m.titulo}`, ...this.ganhar(m.recompensa)];
    e.missoes[m.id] = m.visita ? { estado: "esperando", passos: 0 } : { estado: "concluida" };
    return linhas;
  }
  falar(npcId) {
    const npc = this.perto(npcId), e = this.estado;
    for (const m of this.MS.missoes) {
      const reg = e.missoes[m.id];
      if (!reg || reg.estado !== "ativa") continue;
      const entrega = m.entrega || m.npc;
      if (entrega === npcId) {
        if (this.objetivosOk(m, reg)) return { npc: npcId, falas: m.fim, recompensa: this.concluir(m) };
        const falas = [m.lembrete];
        if (m.objetivos.every((o) => this.feito(reg, o)))
          falas.push("Mas você precisa ficar com pelo menos uma criatura no time! Pegue outra da bolsa antes de entregar.");
        return { npc: npcId, falas, progresso: this.progresso(m, reg), titulo: m.titulo };
      }
      if (m.npc === npcId) return { npc: npcId, falas: [m.lembrete], progresso: this.progresso(m, reg), titulo: m.titulo };
    }
    for (const m of this.MS.missoes) {
      if (m.npc === npcId && this.disponivel(m)) return { npc: npcId, falas: m.pedido, oferta: m.id, titulo: m.titulo, resumo: m.resumo };
    }
    const n = e.conversas[npcId] || 0;
    e.conversas[npcId] = n + 1;
    return { npc: npcId, falas: [npc.falas[n % npc.falas.length]] };
  }
  aceitar(mid) {
    const m = this.MS.missoes.find((x) => x.id === mid), e = this.estado;
    if (!m || !this.disponivel(m)) throw new ErroJogo("Essa missão não está disponível.");
    this.perto(m.npc);
    e.missoes[mid] = { estado: "ativa", fotos: {} };
    const eventos = [`📜 Nova missão: ${m.titulo}`];
    if (m.da_camera && !e.itens.camera) {
      e.itens.camera = 1;
      eventos.push("📷 Você ganhou uma Câmera! Aperte F (ou o botão 📷) para fotografar.");
    }
    return eventos;
  }
  foto(alvos) {
    const e = this.estado;
    if (!e.itens.camera) throw new ErroJogo("Você ainda não tem uma câmera.");
    if (!Array.isArray(alvos)) throw new ErroJogo("Foto inválida.");
    const eventos = [];
    for (const alvo of alvos.slice(0, 30)) {
      if (typeof alvo !== "string") continue;
      const base = alvo.startsWith("fossil:") ? "fossil" : alvo;
      for (const m of this.MS.missoes) {
        const reg = e.missoes[m.id];
        if (!reg || reg.estado !== "ativa") continue;
        for (const o of m.objetivos) {
          if (o.tipo !== "foto" || o.alvo !== base) continue;
          const fotos = (reg.fotos ??= {});
          if (base === "fossil") {
            const marcados = (reg.fosseis ??= []);
            if (marcados.includes(alvo) || marcados.length >= o.qtd) continue;
            marcados.push(alvo);
            fotos.fossil = marcados.length;
            eventos.push(`📍 Fóssil fotografado e local marcado! (${marcados.length}/${o.qtd})`);
          } else if ((fotos[base] || 0) < o.qtd) {
            fotos[base] = (fotos[base] || 0) + 1;
            eventos.push(`📸 Foto: ${this.nomeAlvo(base)}! (${fotos[base]}/${o.qtd})`);
          }
          this.avisarPronta(m, reg, eventos, "Fotos completas!");
        }
      }
    }
    return eventos;
  }
  contarPassos(n) {
    const e = this.estado;
    for (const m of this.MS.missoes) {
      const reg = e.missoes[m.id];
      if (!reg || reg.estado !== "esperando") continue;
      reg.passos = (reg.passos || 0) + n;
      const v = m.visita;
      if (reg.passos >= v.passos) {
        e.missoes[m.id] = { estado: "concluida" };
        return { npc: v.npc, falas: v.falas, recompensa: this.ganhar({ itens: v.itens }), visita: true };
      }
    }
    return null;
  }
  usarItem(item, indice) {
    const e = this.estado;
    if (e.batalha) throw new ErroJogo("Não dá para usar itens no meio da batalha (ainda).");
    const info = this.MS.itens[item];
    if (!info || !(e.itens[item] > 0)) throw new ErroJogo("Você não tem esse item.");
    if (info.usar !== "criatura") throw new ErroJogo("Esse item não se usa assim.");
    const c = e.time[parseInt(indice)];
    if (!c) throw new ErroJogo("Criatura inválida.");
    const hpMax = this.status(c).hp_max;
    if (c.hp >= hpMax) throw new ErroJogo(`${this.nome(c)} já está com a vida cheia.`);
    const antes = c.hp;
    c.hp = Math.min(hpMax, c.hp + Math.max(1, Math.trunc(hpMax * (info.cura ?? 0.5))));
    e.itens[item]--;
    if (e.itens[item] <= 0) delete e.itens[item];
    return [`${info.icone} ${this.nome(c)} recuperou ${c.hp - antes} de vida!`];
  }
  encontroDeMissao(especie, terreno) {
    const s = this.MS.escorpiao;
    if (especie !== s.especie || !s.terrenos.includes(terreno)) return null;
    if (this.estado.missoes[s.missao]?.estado !== "ativa") return null;
    return { especie, min: s.min, max: s.max };
  }

  rota_falar({ npc }) {
    this.exigirJogo();
    if (this.estado.batalha) throw new ErroJogo("Você está em batalha!");
    const dialogo = this.falar(npc);
    this.salvar();
    return { estado: this.publico(), dialogo: copia(dialogo) };
  }
  rota_missao({ aceitar }) { this.exigirJogo(); const eventos = this.aceitar(aceitar); this.salvar(); return { estado: this.publico(), eventos }; }
  rota_foto({ alvos }) { this.exigirJogo(); const eventos = this.foto(alvos); this.salvar(); return { estado: this.publico(), eventos }; }
  rota_item(req) { this.exigirJogo(); const eventos = this.usarItem(req.usar, req.criatura); this.salvar(); return { estado: this.publico(), eventos }; }

  // ---------- Batalha ----------
  iniciarBatalha(especie, nivel, terreno) {
    const e = this.estado, ativo = e.time.findIndex((c) => c.hp > 0), inimigo = this.novaCriatura(especie, nivel);
    e.batalha = { inimigo, ativo, terreno, precisa_trocar: false };
    return [`Um ${this.nome(inimigo)} selvagem apareceu!`, `Vai, ${this.nome(e.time[ativo])}!`];
  }
  efetividade(tg, ta) { return this.T.efetividade[tg]?.[ta] ?? 1; }

  usarGolpe(atk, def, golpeId, rotAtk, rotDef, ladoDef) {
    const g = this.G[golpeId], log = [`${rotAtk} usou ${g.nome}!`];
    if (randint(1, 100) > g.precisao) return log.concat(["Mas errou!"]);
    const ef = this.efetividade(g.tipo, this.C[def.especie].tipo);
    if (ef === 0) return log.concat([`Não teve efeito em ${rotDef}...`]);
    const sa = this.status(atk), sd = this.status(def);
    const base = (((2 * atk.nivel) / 5 + 2) * g.poder * sa.ataque / Math.max(1, sd.defesa)) / 50 + 2;
    const stab = g.tipo === this.C[atk.especie].tipo ? 1.5 : 1;
    const critico = Math.random() < 0.0625;
    const dano = Math.max(1, Math.trunc(base * stab * ef * (critico ? 1.5 : 1) * (0.85 + Math.random() * 0.15)));
    def.hp = Math.max(0, def.hp - dano);
    log.push({ lado: ladoDef, hp: def.hp });
    if (critico) log.push("Golpe crítico!");
    if (ef > 1) log.push("É super efetivo!");
    else if (ef < 1) log.push("Não é muito efetivo...");
    return log;
  }

  turnoInimigo() {
    const b = this.estado.batalha, ini = b.inimigo, jog = this.estado.time[b.ativo];
    return this.usarGolpe(ini, jog, escolher(ini.golpes), `${this.nome(ini)} selvagem`, this.nome(jog), "jogador");
  }

  resolverDesmaios() {
    const e = this.estado, b = e.batalha, ini = b.inimigo, jog = e.time[b.ativo], log = [];
    if (ini.hp <= 0) {
      log.push(`${this.nome(ini)} selvagem desmaiou!`);
      const xp = Math.floor((this.C[ini.especie].xp_base * ini.nivel) / 4);
      if (jog.hp > 0) log.push(...this.ganharXp(jog, xp, b.terreno));
      log.push(...this.contarDerrota(ini.especie));
      e.batalha = null;
      return log;
    }
    if (jog.hp <= 0) {
      log.push(`${this.nome(jog)} desmaiou!`);
      if (e.time.some((c) => c.hp > 0)) b.precisa_trocar = true;
      else {
        log.push("Todas as suas criaturas desmaiaram... Você correu para o centro de cura.");
        for (const c of e.time) this.curar(c);
        [e.jogador.x, e.jogador.y] = this.M.inicio;
        e.batalha = null;
      }
    }
    return log;
  }

  indiceTroca(req) {
    const e = this.estado, i = parseInt(req.indice);
    if (!(i >= 0 && i < e.time.length)) throw new ErroJogo("Criatura inválida.");
    if (e.time[i].hp <= 0) throw new ErroJogo(`${this.nome(e.time[i])} está desmaiado!`);
    if (i === e.batalha.ativo) throw new ErroJogo(`${this.nome(e.time[i])} já está lutando!`);
    return i;
  }

  executar(req) {
    const e = this.estado, b = e.batalha;
    if (!b) throw new ErroJogo("Não há batalha acontecendo.");
    const acao = req.acao, time = e.time;
    if (b.precisa_trocar) {
      if (acao !== "trocar") throw new ErroJogo("Escolha a próxima criatura.");
      b.ativo = this.indiceTroca(req);
      b.precisa_trocar = false;
      return [{ troca: b.ativo }, `Vai, ${this.nome(time[b.ativo])}!`];
    }
    const jog = time[b.ativo], ini = b.inimigo;
    let log = [];
    if (acao === "golpe") {
      const golpe = jog.golpes[parseInt(req.indice)];
      if (golpe === undefined) throw new ErroJogo("Golpe inválido.");
      const vj = this.status(jog).velocidade, vi = this.status(ini).velocidade;
      const jogadorPrimeiro = vj > vi || (vj === vi && Math.random() < 0.5);
      const turnos = [
        [jog, ini, golpe, this.nome(jog), `${this.nome(ini)} selvagem`, "inimigo"],
        [ini, jog, escolher(ini.golpes), `${this.nome(ini)} selvagem`, this.nome(jog), "jogador"],
      ];
      if (!jogadorPrimeiro) turnos.reverse();
      for (const [atk, df, g, ra, rd, lado] of turnos) {
        log = log.concat(this.usarGolpe(atk, df, g, ra, rd, lado));
        if (df.hp <= 0) break;
      }
    } else if (acao === "trocar") {
      b.ativo = this.indiceTroca(req);
      log.push(`Volte, ${this.nome(jog)}!`, { troca: b.ativo }, `Vai, ${this.nome(time[b.ativo])}!`);
      log = log.concat(this.turnoInimigo());
    } else if (acao === "capturar") {
      const chance = 0.25 + 0.6 * (1 - ini.hp / this.status(ini).hp_max);
      log.push("Você lançou um cristal de captura...");
      if (Math.random() < chance) {
        log.push(`Pegou! ${this.nome(ini)} foi capturado!`);
        if (time.length < TAMANHO_TIME) { time.push(ini); log.push(`${this.nome(ini)} entrou para o seu time.`); }
        else { e.caixa.push(ini); log.push(`Seu time está cheio. ${this.nome(ini)} foi para a bolsa dimensional (tecla B).`); }
        e.batalha = null;
        return log;
      }
      log.push(`Ah não! ${this.nome(ini)} escapou do cristal!`);
      log = log.concat(this.turnoInimigo());
    } else if (acao === "fugir") {
      if (this.status(jog).velocidade >= this.status(ini).velocidade || Math.random() < 0.6) {
        e.batalha = null;
        return ["Você fugiu em segurança!"];
      }
      log.push("Não conseguiu fugir!");
      log = log.concat(this.turnoInimigo());
    } else throw new ErroJogo("Ação desconhecida.");
    return log.concat(this.resolverDesmaios());
  }
}
