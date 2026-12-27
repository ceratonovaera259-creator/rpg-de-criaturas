// Oficina dos bichos: os modelos de cubinhos (animais, seres e dragões) são montados numa linha separada
// do processador (oficina-trabalho.js). Montar um só já segurava o jogo por um instante enquanto o jogador andava.
let trabalho; // undefined = ainda não abriu; null = o aparelho não tem (cada classe monta do jeito antigo)
const esperando = new Map();
let numero = 0;

function falhou() {
  trabalho?.terminate();
  trabalho = null;
  const restantes = [...esperando.values()];
  esperando.clear();
  for (const r of restantes) r.senao();
}
function abrir() {
  try {
    trabalho = new Worker(new URL("./oficina-trabalho.js", import.meta.url), { type: "module" });
    trabalho.onmessage = ({ data }) => { const r = esperando.get(data.n); esperando.delete(data.n); r?.pronto(data.modelo); };
    trabalho.onerror = falhou;
  } catch { trabalho = null; }
}

// tipo: "bicho" | "voador" | "ser" | "dragao"; args: o que a função de montar recebe; senao: monta aqui mesmo
export function encomendar(tipo, args, pronto, senao) {
  if (trabalho === undefined) abrir();
  if (!trabalho) return senao();
  const n = ++numero;
  esperando.set(n, { pronto, senao });
  trabalho.postMessage({ n, tipo, args });
}
