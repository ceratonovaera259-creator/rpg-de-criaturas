// Os ajustes do jogador (Beta 6.0): qualidade da imagem, letras, clima, teclas e botões do celular. Ficam guardados no aparelho.
const CHAVE = "rpg-ajustes";
const PADRAO = { qualidade: "alta", letra: 1, nevoa: true, tempestade: true, tremor: true, botoes: 100, alfa: 100, canhoto: false, teclas: {} };
// part: quantidade de partículas · nevoa e grama: de quanto em quanto tempo (s) são refeitas · quadros: limite por segundo (0 = sem limite)
export const QUALIDADES = {
  alta: { nome: "Alta", part: 1, nevoa: 0.066, grama: 0.09, quadros: 0, nuvens: true },
  media: { nome: "Média", part: 0.5, nevoa: 0.13, grama: 0.16, quadros: 0, nuvens: true },
  baixa: { nome: "Baixa", part: 0.2, nevoa: 0.2, grama: 0.3, quadros: 30, nuvens: false },
};
export const LETRAS = [[1, "Normal"], [1.15, "Grande"], [1.3, "Muito grande"]];
// cada função e a tecla dela de fábrica (o código do jogo sempre fala na de fábrica; traduzir() faz a troca)
export const ACOES = [["w", "andar para cima"], ["s", "andar para baixo"], ["a", "andar para a esquerda"], ["d", "andar para a direita"], ["e", "falar e usar"], ["l", "ler o mural"], ["f", "tirar foto"],
  ["j", "diário"], ["t", "time"], ["b", "Bolsa Dimensional"], ["c", "vestir ou tirar a roupa"], ["p", "trocar de personagem"], ["v", "primeira pessoa"], ["m", "ligar ou desligar o som"]];

export const aj = { ...PADRAO, teclas: {} };
try { // o que veio estragado volta ao de fábrica
  const g = JSON.parse(localStorage.getItem(CHAVE)) || {};
  for (const k of ["nevoa", "tempestade", "tremor", "canhoto"]) if (typeof g[k] === "boolean") aj[k] = g[k];
  if (Object.hasOwn(QUALIDADES, g.qualidade)) aj.qualidade = g.qualidade;
  if (LETRAS.some(([n]) => n === g.letra)) aj.letra = g.letra;
  if (g.botoes >= 70 && g.botoes <= 130) aj.botoes = g.botoes;
  if (g.alfa >= 20 && g.alfa <= 100) aj.alfa = g.alfa;
  for (const [a] of ACOES) if (typeof g.teclas?.[a] === "string" && serve(g.teclas[a])) aj.teclas[a] = g.teclas[a];
  const dono = ACOES.find(([a]) => a !== "l" && aj.teclas[a] === "l")?.[0]; // quem já usava o L antes de ele virar "ler o mural" continua com ele
  if (dono && !aj.teclas.l) aj.teclas.l = dono;
  if (new Set(ACOES.map(([a]) => teclaDe(a))).size < ACOES.length) aj.teclas = {};
} catch {}

const ouvintes = [];
export const aoMudar = (f) => { ouvintes.push(f); };
export const qual = () => QUALIDADES[aj.qualidade];
function aplicar() {
  if (typeof document === "undefined") return; // os pintores em segundo plano também leem este arquivo
  const r = document.documentElement;
  r.style.setProperty("--fl", aj.letra); r.style.setProperty("--bt", aj.botoes / 100); r.style.setProperty("--bt-alfa", aj.alfa / 100);
  r.classList.toggle("canhoto", aj.canhoto);
}
export function mudar(k, v) {
  aj[k] = v;
  try { localStorage.setItem(CHAVE, JSON.stringify(aj)); } catch {}
  aplicar();
  for (const f of ouvintes) f(k);
}
aplicar();

// ---------- teclas ----------
export function serve(t) { return t.length === 1 && !" +-=".includes(t); } // setas, Esc, Enter, espaço e o zoom são fixos
export function teclaDe(acao) { return aj.teclas[acao] || acao; }
export const nomeTecla = (acao) => teclaDe(acao.toLowerCase()).toUpperCase();
// a tecla apertada → a de fábrica da mesma função; letra sem função → null; as outras (setas, Esc...) passam direto
export function traduzir(e) {
  if (e.key?.length !== 1) return e.key;
  const t = e.key.toLowerCase(), a = ACOES.find(([x]) => teclaDe(x) === t);
  return a ? a[0] : /^[\p{L}\d]$/u.test(t) ? null : e.key;
}
export function trocarTecla(acao, nova) { // se a tecla já era de outra função, as duas trocam de lugar
  const outra = ACOES.find(([x]) => x !== acao && teclaDe(x) === nova)?.[0], teclas = { ...aj.teclas };
  if (outra) teclas[outra] = teclaDe(acao);
  teclas[acao] = nova;
  mudar("teclas", teclas);
  return outra;
}
