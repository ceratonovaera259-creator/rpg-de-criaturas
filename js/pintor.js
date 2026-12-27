// Pinta o chão e os quadros do andar numa linha separada do processador (pintor-trabalho.js),
// para o jogo não congelar enquanto o personagem anda. Se o aparelho não tiver isso, o mapa pinta do jeito antigo.
import { quadrosDoAndar, temAndar, guardarAndar } from "./personagem.js";

const JUNTOS = 2; // poucos pedidos por vez: assim o próximo é sempre o mais urgente

export class Pintor {
  constructor(mapa) {
    this.mapa = mapa;
    this.pedidos = new Set();
    try {
      this.w = new Worker(new URL("./pintor-trabalho.js", import.meta.url), { type: "module" });
      this.w.onmessage = (e) => this.receber(e.data);
      this.w.onerror = () => this.desistir();
      this.w.postMessage({ mapa: mapa.m });
    } catch { this.w = null; }
  }
  get vivo() { return !!this.w; }
  desistir() { this.w?.terminate(); this.w = null; this.pedidos.clear(); }

  receber(r) {
    this.pedidos.delete(r.chave);
    if (r.andar) guardarAndar(r.chave, r.andar);
    else this.mapa.guardarPedaco(r.ci, new ImageData(r.cores, r.w, r.h), r.solo);
  }
  pedir(chave, corpo) {
    if (!this.w || this.pedidos.has(chave) || this.pedidos.size >= JUNTOS) return;
    this.pedidos.add(chave);
    this.w.postMessage({ chave, ...corpo });
  }
  chao(ci) { if (!this.mapa.pedacos[ci]) this.pedir(`chao${ci}`, { ci }); }

  // a cada quadro: primeiro o que está na tela, depois o andar do personagem, depois os pedaços em volta
  passar(naTela, emVolta) {
    if (!this.w) return;
    for (const ci of naTela) this.chao(ci);
    if (this.pedidos.size >= JUNTOS) return;
    const { heroi, sobretudo, dir } = this.mapa;
    for (const q of quadrosDoAndar(heroi, sobretudo, dir)) {
      if (this.pedidos.size >= JUNTOS) return;
      if (!temAndar(q.chave)) this.pedir(q.chave, { op: q.op });
    }
    for (const ci of emVolta) this.chao(ci);
  }
}
