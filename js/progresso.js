// Progresso num arquivo (ou num código para copiar e colar): o mesmo serve no PC e no celular.
// limpar() confere tudo antes de entrar no jogo, igual ao servidor/progresso.py.
const RUIM = "Esse arquivo não parece ser um progresso do RPG de Criaturas, ou está incompleto.";
const falha = () => { throw new Error(RUIM); };
const num = (v, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : falha());
const dic = (v) => (v == null ? {} : typeof v === "object" && !Array.isArray(v) ? v : falha());
const lista = (v) => (v == null ? [] : Array.isArray(v) ? v : falha());
const tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const textos = (v, vale = () => true) => [...new Set(lista(v).filter((x) => typeof x === "string" && x.length <= 80 && vale(x)))];
const contas = (v, vale = () => true) => Object.fromEntries(Object.entries(dic(v)).filter(([k]) => k.length <= 80 && k !== "__proto__" && vale(k)).map(([k, n]) => [k, num(n, 0, 1e6)]));

export const MAX_ANOTACOES = 1500; // dos cinco personagens juntos (igual ao servidor/missoes.py)
export const autorValido = (v) => typeof v === "string" && /^[a-z]{1,20}$/.test(v); // quem assina a anotação: o id do personagem (herois.js)

// o número do fóssil: primeiro os das missões, depois os do mapa (a mesma ordem do moradores.js)
export const fossilValido = (v, m) => Number.isInteger(v) && v >= 0 && v < (m.MS.fosseis || []).length + (m.M.fosseis || []).length;

export function limpar(p, m) { // m: o motor.js (dados do jogo e contas das criaturas)
  p = dic(p);
  const criatura = (c) => {
    c = dic(c);
    if (typeof c.especie !== "string" || !tem(m.C, c.especie)) falha();
    const nivel = num(c.nivel, 1, 100), golpes = textos(c.golpes, (g) => tem(m.G, g)).slice(0, 4);
    if (!golpes.length) falha();
    const nova = { especie: c.especie, nivel, golpes, xp: num(c.xp, m.xpParaNivel(nivel), nivel < 100 ? m.xpParaNivel(nivel + 1) - 1 : 1e9) };
    nova.hp = num(c.hp, 0, m.status(nova).hp_max);
    return nova;
  };
  const missao = (r) => {
    r = dic(r);
    if (!["ativa", "esperando", "concluida"].includes(r.estado)) falha();
    const n = { estado: r.estado };
    for (const k of ["fotos", "derrotas"]) if (k in r) n[k] = contas(r[k]);
    for (const k of ["fosseis", "visitas"]) if (k in r) n[k] = textos(r[k]);
    if ("passos" in r) n.passos = num(r.passos, 0, 1e6);
    return n;
  };
  const ids = new Set(), murais = new Set(), anotacoes = [];
  for (let a of lista(p.anotacoes).slice(0, MAX_ANOTACOES)) {
    a = dic(a);
    if (["titulo", "texto", "data"].some((k) => typeof a[k] !== "string")) falha();
    const id = num(a.id, 1, 1e9);
    if (ids.has(id)) continue;
    ids.add(id);
    const n = { id, titulo: a.titulo.slice(0, 60), texto: a.texto.slice(0, 3000), data: a.data.slice(0, 20) };
    if (autorValido(a.autor)) n.autor = a.autor;
    if (fossilValido(a.fossil, m)) n.fossil = a.fossil;
    if (Number.isInteger(a.sobre)) n.sobre = a.sobre;
    if (typeof a.foto === "string" && /^[0-9a-f]{16}$/.test(a.foto)) n.foto = a.foto; // só o código: a foto fica no aparelho
    const noMural = typeof a.lugar === "string" && (m.M.murais || []).some((x) => x.lugar === a.lugar);
    if (noMural && Number.isInteger(a.responde)) { n.lugar = a.lugar; n.responde = a.responde; } // respostas: quantas houver
    else if (noMural && !murais.has(`${a.lugar}|${n.autor}`)) { murais.add(`${a.lugar}|${n.autor}`); n.lugar = a.lugar; }
    anotacoes.push(n);
  }
  for (const n of anotacoes) if ("responde" in n && !ids.has(n.responde)) n.responde = 0;
  for (const n of anotacoes) if ("sobre" in n && !ids.has(n.sobre)) delete n.sobre; // o registro só aponta para um bilhete que veio junto
  const j = dic(p.jogador), time = lista(p.time), caixa = lista(p.caixa), missoes = new Set(m.MS.missoes.map((x) => x.id)), paginas = new Set(m.DI.paginas.map((x) => x.id)), regioes = new Set(m.M.regioes.map((x) => x.nome));
  if (time.length < 1 || time.length > 6 || caixa.length > 2000) falha();
  return {
    jogador: { x: num(j.x, 0, m.M.largura - 1), y: num(j.y, 0, m.M.altura - 1), mapa: num(j.mapa ?? 0, 0, 10000) },
    time: time.map(criatura), caixa: caixa.map(criatura), batalha: null, // uma batalha no meio não viaja no arquivo
    missoes: Object.fromEntries(Object.entries(dic(p.missoes)).filter(([k]) => missoes.has(k)).map(([k, v]) => [k, missao(v)])),
    itens: contas(p.itens, (k) => tem(m.MS.itens, k)), yanjiro: { xp: num(dic(p.yanjiro).xp ?? 0, 0, 1e9) }, conversas: contas(p.conversas, (k) => tem(m.MS.npcs, k)),
    paginas: textos(p.paginas, (x) => paginas.has(x)), anotacoes,
    ...("lugares" in p ? { lugares: textos(p.lugares, (x) => regioes.has(x)) } : {}),
  };
}

// ---------- o arquivo e o código ----------
const MARCA = "rpg-de-criaturas";
export const embrulhar = (progresso, versao) => JSON.stringify({ jogo: MARCA, formato: 1, versao, data: new Date().toISOString(), personagem: localStorage.getItem("rpg-personagem") || "yanjiro", progresso });
export function desembrulhar(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { falha(); }
  if (o?.jogo !== MARCA || typeof o.progresso !== "object" || !o.progresso) falha();
  return o;
}
const passar = async (bytes, por) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(por)).arrayBuffer());
export async function paraCodigo(texto) { // apertado, para caber numa mensagem
  let b = new TextEncoder().encode(texto), marca = "RPG1.";
  if (window.CompressionStream) { b = await passar(b, new CompressionStream("gzip")); marca = "RPG2."; }
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return marca + btoa(s);
}
export async function doCodigo(codigo) {
  const c = codigo.replace(/\s+/g, "");
  if (c.startsWith("{")) return codigo; // colou o conteúdo do arquivo: também vale
  if (!/^RPG[12]\./.test(c)) falha();
  if (c[3] === "2" && !window.DecompressionStream) throw new Error("Este aparelho é antigo demais para ler esse código. Use o arquivo.");
  try {
    let b = Uint8Array.from(atob(c.slice(5)), (x) => x.charCodeAt(0));
    if (c[3] === "2") b = await passar(b, new DecompressionStream("gzip"));
    return new TextDecoder().decode(b);
  } catch { return falha(); }
}
