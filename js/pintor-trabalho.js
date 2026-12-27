// Roda fora da linha principal do jogo: recebe pedidos do pintor.js e devolve os pixels prontos.
import { Mapa } from "./mapa.js";
import { pintar } from "./personagem.js";

let chao = null;
onmessage = ({ data }) => {
  if (data.mapa) { chao = Mapa.soChao(data.mapa); return; }
  if (data.op) {
    const andar = pintar(data.op);
    postMessage({ chave: data.chave, andar }, [andar.d.buffer]);
    return;
  }
  const { w, h, cores } = chao.pintarPedaco(data.ci), solo = chao.soloPedacos[data.ci];
  chao.soloPedacos[data.ci] = null; // o buffer vai embora para o jogo, sem cópia
  postMessage({ chave: data.chave, ci: data.ci, w, h, cores, solo }, [cores.buffer, solo.buffer]);
};
