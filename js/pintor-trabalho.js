// Roda fora da linha principal do jogo: recebe pedidos do pintor.js e devolve os pixels prontos.
import { Mapa, pintarObjeto } from "./mapa.js";
import { pintar } from "./personagem.js";
import { pintarArvore } from "./arvores.js";

let chao = null;
onmessage = ({ data }) => {
  if (data.mapa) { chao = Mapa.soChao(data.mapa); return; }
  if (data.op) {
    const andar = pintar(data.op);
    postMessage({ chave: data.chave, andar }, [andar.d.buffer]);
    return;
  }
  if (data.arvore) {
    const arvore = pintarArvore(data.arvore);
    postMessage({ chave: data.chave, nome: data.arvore, arvore }, [arvore.cores.buffer]);
    return;
  }
  if (data.fino) {
    const fino = pintarObjeto(data.fino);
    postMessage({ chave: data.chave, nome: data.fino, fino }, [fino.cores.buffer]);
    return;
  }
  const { w, h, cores } = chao.pintarPedaco(data.ci), solo = chao.soloPedacos[data.ci];
  chao.soloPedacos[data.ci] = null; // o buffer vai embora para o jogo, sem cópia
  postMessage({ chave: data.chave, ci: data.ci, w, h, cores, solo }, [cores.buffer, solo.buffer]);
};
