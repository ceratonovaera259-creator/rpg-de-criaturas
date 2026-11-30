// Motor do jogo rodando no próprio aparelho (versão do celular / APK / site).
//
// É a mesma lógica do servidor em Python (servidor/jogo.py, batalha.py e criatura.py),
// traduzida para JavaScript, para o jogo funcionar sem o computador ligado e até sem
// internet. O save fica guardado no aparelho (localStorage).
//
// IMPORTANTE: ao mudar uma regra no Python, mude aqui também (e vice-versa).

const CHAVE_SAVE = "rpg-save";
const NIVEL_MAX = 100;
const TAMANHO_TIME = 6;
const MAX_LOTE = 24;
const INICIAIS = ["brasito", "gotalim", "brotinho"];
const DIRECOES = {
  cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0],
  "cima-esquerda": [-1, -1], "cima-direita": [1, -1], "baixo-esquerda": [-1, 1], "baixo-direita": [1, 1],
};

class ErroJogo extends Error {}
const randint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)];
const copia = (o) => JSON.parse(JSON.stringify(o));

export class Motor {
  static async carregar(base = "") {
    const ler = async (nome) => (await fetch(`${base}dados/${nome}${nome === "versao.json" ? `?t=${Date.now()}` : ""}`, { cache: "no-cache" })).json();
    const [criaturas, golpes, tipos, mapa, versao] = await Promise.all(
      ["criaturas.json", "golpes.json", "tipos.json", "mapa.json", "versao.json"].map(ler));
    return new Motor({ criaturas, golpes, tipos, mapa, versao });
  }

  constructor(d) {
    this.C = d.criaturas; this.G = d.golpes; this.T = d.tipos; this.M = d.mapa; this.V = d.versao;
    try { this.estado = JSON.parse(localStorage.getItem(CHAVE_SAVE)); } catch { this.estado = null; }
    if (this.estado) this.ajustarAoMapa();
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
  salvar() { localStorage.setItem(CHAVE_SAVE, JSON.stringify(this.estado)); }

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
  aprenderNoNivel(c) {
    const log = [];
    for (const [n, g] of this.C[c.especie].aprende) {
      if (n !== c.nivel || c.golpes.includes(g)) continue;
      const novo = this.G[g];
      if (c.golpes.length < 4) { c.golpes.push(g); log.push(`${this.nome(c)} aprendeu ${novo.nome}!`); continue; }
      const fraco = c.golpes.reduce((a, b) => (this.G[b].poder < this.G[a].poder ? b : a));
      if (novo.poder > this.G[fraco].poder) {
        c.golpes[c.golpes.indexOf(fraco)] = g;
        log.push(`${this.nome(c)} esqueceu ${this.G[fraco].nome} e aprendeu ${novo.nome}!`);
      }
    }
    return log;
  }
  verificarEvolucao(c, terreno) {
    for (const evo of this.C[c.especie].evolucoes || []) {
      if (c.nivel < evo.nivel || (evo.terreno && evo.terreno !== terreno)) continue;
      const antigo = this.nome(c), hpAntigo = this.status(c).hp_max;
      c.especie = evo.para;
      c.hp += this.status(c).hp_max - hpAntigo;
      return [`O quê?! ${antigo} está evoluindo...`, `${antigo} evoluiu para ${this.nome(c)}!`, ...this.aprenderNoNivel(c)];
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
    });
  }
  exigirJogo() { if (!this.estado) throw new ErroJogo("Nenhum jogo iniciado."); }

  // ---------- Rotas (as mesmas do servidor) ----------
  rota_dados() {
    return copia({ criaturas: this.C, golpes: this.G, tipos: this.T, mapa: this.M, iniciais: INICIAIS, versao: this.V.versao });
  }
  rota_versao() { return copia(this.V); }
  rota_estado() { return { estado: this.publico() }; }

  rota_novo_jogo({ inicial }) {
    if (!INICIAIS.includes(inicial)) throw new ErroJogo("Criatura inicial inválida.");
    const [x, y] = this.M.inicio;
    this.estado = { jogador: { x, y, mapa: this.M.versao }, time: [this.novaCriatura(inicial, 5)], caixa: [], batalha: null };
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
        if (!eventos.length) eventos.push("Suas criaturas foram totalmente curadas!");
      }
    }
    if (!andou) return { estado: this.publico(), eventos, moveu: false };
    this.salvar();
    return { estado: this.publico(), eventos, moveu: true };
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
