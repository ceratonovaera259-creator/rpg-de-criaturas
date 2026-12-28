// Os Bestiais que dá para escolher: a ficha de cada um (vem das anotações da Beta 5.0 e do GEMINI.md) e as medidas do desenho.
// Quem desenha é o personagem.js; os elementos (vento, rochas, energia...) estão em elementos.js.
import { criarPaleta } from "./pincel.js";

// segundos de cada animação de quando está parado
export const DURACAO = { folego: 6.4, cabelo: 6, chamas: 7.5, diario: 10, vento: 8.5, serpente: 10, rochas: 10, urso: 9.5, energia: 10.5, espalha: 9.5, trevas: 8.5, dragao: 11,
  registro: 9 }; // registro: olha o mural, tira a foto e anota (só quando ele lê o bilhete de um amigo; não entra no sorteio)
export const NOMES_ANIMACAO = {
  folego: "Respirar fundo", cabelo: "Cabelo ao vento", diario: "Ler o diário", chamas: "Chamas", vento: "Invocar o vento", serpente: "Serpente do olhar tríplice",
  rochas: "Rochas flutuando", urso: "Urso de pedra", energia: "Energia emanando", espalha: "Energia no ambiente", trevas: "Trevas", dragao: "Dragão de escuridão",
};

const BASE = { // as cores do Yanjiro; os outros trocam só o que é deles
  linha: "#1b1521", linhaPele: "#7d4640", linhaCab: "#6d6390", linhaCalca: "#0c0b10", linhaLaco: "#7a2a10", linhaSob: "#5b5276",
  pele: "#f7dac6", peleLuz: "#ffefe2", peleS: "#e0b29b", peleS2: "#c08a76",
  cab: "#f7f5fb", cabS: "#d3cbe4", cabS2: "#a79cc4", verm: "#e0383e", amar: "#f7ca38", roxo: "#8a4fd6", preto: "#1b1521",
  olho: "#ffd21c", olhoLuz: "#fff6a8", branco: "#ffffff", cic: "#c9434d", cicS: "#96303c",
  calca: "#2b2932", calcaLuz: "#45424f", calcaS: "#1a181f", laco: "#f26a2c", lacoLuz: "#ff9a55", lacoS: "#b8471e",
  palha: "#dcbc7c", palhaS: "#a98648", tira: "#9a2b2b", sob: "#f0eef6", sobS: "#cbc5da", sobS2: "#a39bbb", faixa: "#7b48c4", faixaS: "#5a3096", sobLuz: "#ffffff",
  capa: "#7a3b2e", capaS: "#54241b", folha: "#f7ecd0", folhaS: "#d6c49a", tinta: "#8a7458",
  cam: "#3a3f4c", camS: "#22252e", camLuz: "#7c869c", lente: "#8fd0f0", pena: "#fbf8ff", // câmera e pena de escrever
  mec: "#f7f5fb", mecS: "#d3cbe4", // segunda cor do cabelo
};
const cores = (c) => criarPaleta({ ...BASE, ...c });

// corpo e cabeca: largura; altura: a do Yanjiro (1,98 m) é 0,86.
// cabelo: alto (quanto espeta), grosso, lado e nuca (comprimento); as letras dizem a cor de cada mecha (a ou b);
//         fios: riscos da segunda cor no topo; chama: pontas coloridas do Yanjiro
// roupa: a peça que veste e tira no C (o desenho de cada parte está em personagem.js)
// rosto: sobrancelha (dentro e fora: positivo desce), pálpebra (fecha) e a linha da boca
export const HEROIS = {
  yanjiro: {
    nome: "Yanjiro", posicao: "Capitão", alturaM: "1,98 m", idade: 20, peso: "150 kg", elemento: "Fogo", ser: null, cor: "#ff8a2c",
    jeito: "Capitão dos Bestiais e segundo no comando.",
    corpo: 0.86, cabeca: 0.86, altura: 0.86, paleta: cores({}), brincos: "direita",
    cabelo: { // pontas altas, uma grande de ponta dupla de cada lado, testa livre, mechas compridas dos lados e atrás comprido e cheio
      chama: true, alto: 1, grosso: 1, lado: 0, nuca: 1.25, corta: -6, coroa: "a", tras: "aaaaa", fios: [],
      frente: [[-7, 5, -17, 25, 5, -3, -12, 28], [7, 5, 17, 25, 5, 3, 12, 28], [-8, 3, -20, 16, 4.8, -4, -22, 11], [8, 3, 20, 16, 4.8, 4, 22, 11], [-8, 0, -21, 5, 4.6, -3, -22, 0], [8, 0, 21, 5, 4.6, 3, 22, 0],
        [-4, -7, -10, -28, 4.8, -2, -14, -23], [5, -7, 11, -27, 4.8, 2, 15, -22], [0.6, -8, 1.4, -34, 5.2, 1.6, -3.6, -28], [-7, -4, -29, -21, 5, -5, -21, -28, 0.5], [7, -4, 29, -22, 5, 5, 21, -29, 0.5]],
      topoLiso: true, topo: [[-5.4, -22, -10, -31, 3, -1], [5.4, -22, 10, -31.6, 3, 1], [-1.6, -23, -3.4, -34, 3.2, -0.8], [2.2, -23, 4, -34.6, 3.2, 0.8]],
      laterais: [[-11.4, -17, -13, 8.4, 2.7, 2.4], [11.4, -17, 13, 8.4, 2.7, -2.4]],
      deLado: [[-7, 8, -16, 29, 5, 3, -11, 32], [-8, 5, -22, 21, 5, 4, -19, 26], [-8, 2, -24, 10, 4.8, 5, -22, 15], [-8, -2, -24, 0, 4.8, 5, -24, 5], [-2, -7, -9, -29, 5.4, 3, -14, -24], [4, -8, 6, -31, 5.6, 2, 0, -28], [-6, -4, -27, -20, 5.6, 5, -20, -26, 0.5]],
      topoLado: [[5, -22, 9.4, -30.6, 2.8, 1.2], [1.4, -23, 2.4, -34, 3.2, 1]], lateraisLado: [[-1.6, -16, -0.4, 5, 2.1, -1.8], [-6, -12, -6.6, 9, 3, 1.4], [-9, -12, -12, 11, 3.4, 1.4]],
    },
    rosto: { dentro: 0, fora: 0, fecha: 0, boca: [[-2.8, -2.4], [0, -2.2], [3.4, -3]] },
    cicatriz: { // do abdômen ao lado direito do pescoço
      frente: [[-7.4, -43.4], [-4.4, -48], [-6.8, -53], [-5, -58.6], [-7.6, -64], [-5.6, -69], [-4.6, -74.4]], pontos: [[-5.4, -46], [-5.4, -51], [-6, -61], [-6.6, -66.6]],
      lado: [[7, -43], [6, -48], [8, -53], [6.6, -59], [7.6, -65], [4, -70], [3.4, -75.4]], vista: "direita",
    },
    roupa: { nome: "o sobretudo" },
    animacoes: ["folego", "cabelo", "chamas", "diario"],
  },
  sanjo: {
    nome: "Sanjo", posicao: "Comandante", alturaM: "1,88 m", idade: 20, peso: "150 kg", elemento: "Trevas", ser: "Dragão de escuridão", cor: "#9a6cf0",
    jeito: "Comandante dos Bestiais e irmão gêmeo do Yanjiro.",
    corpo: 0.87, cabeca: 0.83, altura: 0.817, brincos: "esquerda",
    paleta: cores({ linhaCab: "#0b0912", cab: "#2c2838", cabS: "#1e1a28", cabS2: "#4b455e", mec: "#f1eef8", mecS: "#b9b2cc",
      laco: "#4a3a78", lacoLuz: "#7a66b4", lacoS: "#2e2450", linhaLaco: "#151026", olho: "#a8141f", olhoLuz: "#f0606a",
      sob: "#1d1b23", sobS: "#121017", sobS2: "#0a090d", sobLuz: "#35323f", linhaSob: "#050408", faixa: "#504e59", faixaS: "#35333d", cam: "#17151c", camS: "#09080c", camLuz: "#2b2833", calca: "#25232d", calcaLuz: "#3e3b4a", calcaS: "#16141c" }),
    cabelo: { alto: 0.78, grosso: 1.12, lado: 3, nuca: 1.05, coroa: "a", franja: "abaaba", tras: "aaaaa", perfil: "abaaa", fios: [] }, // mechas brancas só na franja
    rosto: { dentro: 0.5, fora: 0.2, fecha: 0.5, boca: [[-2.8, -2.4], [0, -2.4], [3, -2.4]] },
    cicatriz: null,
    roupa: { nome: "o sobretudo", corte: true, barra: -4, aba: 22, gola: "larga", camisa: true, costura: true },
    animacoes: ["folego", "cabelo", "trevas", "dragao", "diario"],
  },
  aeshren: {
    nome: "Aeshren", posicao: "Imediato do capitão", alturaM: "1,97 m", idade: 18, peso: "147 kg", elemento: "Vento", ser: "Serpente do olhar tríplice", cor: "#5fd07a",
    jeito: "Braço direito do Yanjiro. O olhar dele já é um desafio.",
    corpo: 0.86, cabeca: 0.855, altura: 0.855, brincos: null,
    paleta: cores({ pele: "#f6c6ae", peleLuz: "#ffe0ce", peleS: "#d99f87", peleS2: "#b0745e", linhaPele: "#6e3c2e", cic: "#b5493f", cicS: "#83302b",
      linhaCab: "#1d4a35", cab: "#3f9a5e", cabS: "#2b7347", cabS2: "#1f5a37", mec: "#f3f8f2", mecS: "#bcd6c4", olho: "#35d06a", olhoLuz: "#c8ffd2",
      laco: "#4e9a3c", lacoLuz: "#8acb62", lacoS: "#316b2a", linhaLaco: "#173a18", sob: "#1f5638", sobS: "#143d27", sobS2: "#0d2b1b", sobLuz: "#35794f", linhaSob: "#071a10", faixa: "#f1f6f0", faixaS: "#b9ccbf", calca: "#29302c", calcaLuz: "#424d46", calcaS: "#181e1b", tira: "#2f6b34" }),
    cabelo: { // pontas grandes e grossas abrindo para cima e para os lados; só algumas mechas na testa; atrás comprido, mas nem tanto
      alto: 1, grosso: 1, lado: 0, nuca: 0.8, corta: 2, coroa: "abaabaabaa", tras: "abaab", fios: [[-3.6, -4.4], [4.8, 5.6]],
      frente: [[-7, 4, -18, 12, 4.6, -3, -14, 15], [7, 4, 18, 12, 4.6, 3, 14, 15], [-8, 0, -26, 2, 5.6, -3, -22, 7], [8, 0, 26, 1, 5.6, 3, 22, 6], [-8, -4, -27, -13, 6.4, -3, -25, -7], [8, -4, 27, -14, 6.4, 3, 25, -8],
        [-6, -7, -20, -26, 7, -3, -23, -20], [6, -7, 20, -27, 7, 3, 23, -21], [-3, -8, -9, -34, 7, -2, -14, -29], [3, -8, 7, -36, 7, 2, 13, -31]],
      topo: [[-6, -21.6, -13, -34, 4.4, -1.6], [6, -21.6, 13, -34, 4.4, 1.6, "b"], [0, -22, -1.4, -40, 5, 1.6]],
      laterais: [[-10.6, -16, -13, -4, 2.8, 1.2], [10.6, -16, 13, -4, 2.8, -1.2]], soltas: [[-3.6, -21, -6.6, -11.6, 2.2, 1.2], [-1.4, -21, -1, -13, 1.8, 0.8, "b"], [5.6, -21, 8.4, -12, 2, -1.2]],
      deLado: [[-7, 7, -16, 18, 4.8, 2, -11, 20], [-8, 3, -25, 11, 5.4, 4, -21, 15], [-8, -1, -29, -3, 6, 4, -27, 4], [-7, -5, -25, -18, 6.6, 4, -28, -11], [-3, -7, -15, -31, 7, 3, -20, -26], [2, -7, -1, -36, 7, 2, -7, -33], [6, -6, 12, -28, 6, 1.4, 7, -31]],
      topoLado: [[5, -21.6, 13, -31, 4, 1.4], [0, -22, -1, -38, 5, 1.6, "b"]], lateraisLado: [[-0.6, -16, 0.4, -4, 2.8, -1], [-6, -13, -8, -1, 3.6, 1.2, "b"], [-9, -12, -12, 2, 3.8, 1.2]], soltasLado: [[5.4, -21, 9.4, -12.6, 1.8, -1]],
    },
    rosto: { dentro: 0.7, fora: -0.5, fecha: 0, boca: [[-3, -2], [0.6, -2.1], [3.8, -3.8]] },
    cicatriz: { // desce do peito para o abdômen
      frente: [[-7, -67], [-4, -61.5], [-5.6, -56.5], [-2.4, -51], [-3.6, -46.4], [-0.6, -41.8]], pontos: [[-5.4, -64], [-5, -58.8], [-3.6, -53.4], [-3.2, -48.6]],
      lado: [[8, -66], [9.4, -60], [7.6, -55], [8, -50], [6.4, -46], [7, -42]], doisLados: true,
    },
    roupa: { nome: "o sobretudo curto", corte: true, barra: -43, aba: 14.4, gola: "curva" },
    animacoes: ["folego", "cabelo", "vento", "serpente", "diario"],
  },
  velkram: {
    nome: "Velkram", posicao: "Imediato do comandante", alturaM: "1,95 m", idade: 17, peso: "200 kg", elemento: "Pedra/Rocha", ser: "Urso de pedra e raios", cor: "#c08a4e",
    jeito: "A muralha da equipe, o mais largo de todos. Irmão mais novo do Aeshren.",
    corpo: 1.03, cabeca: 0.89, altura: 0.847, brincos: null,
    paleta: cores({ pele: "#bf8659", peleLuz: "#dba677", peleS: "#9c653f", peleS2: "#72442a", linhaPele: "#452517", cic: "#e2a08a", cicS: "#7c3b2c",
      linhaCab: "#20140d", cab: "#6b4428", cabS: "#4d2f1b", cabS2: "#8c5f3a", mec: "#2f5a35", mecS: "#1f3f25", olho: "#e0a030", olhoLuz: "#ffe2a0",
      laco: "#8a5a2e", lacoLuz: "#bd8850", lacoS: "#5e3a1b", linhaLaco: "#2f1b0b", sob: "#4b3020", sobS: "#352013", sobS2: "#23140b", sobLuz: "#6d4a32", linhaSob: "#1a0e07", faixa: "#c49a62", faixaS: "#8a6438", pedra: "#7d7a78", pedraS: "#565250", pedraLuz: "#aba7a2", calca: "#33342a", calcaLuz: "#50523f", calcaS: "#1f2019", tira: "#5e3a1b" }),
    cabelo: { // cheio e bagunçado, pontas para todo lado, mechas na testa; atrás para um pouco antes do pescoço
      alto: 1, grosso: 1, lado: 0, nuca: 0.75, corta: 1.5, coroa: "aabaaabaaabaa", franja: "abaaba", tras: "abaab", perfil: "aabab", fios: [[-4, -5], [5, 6]],
      frente: [[-7, 6, -15, 17, 4.6, -2, -11, 19], [7, 6, 15, 17, 4.6, 2, 11, 19], [-8, 4, -20, 11, 4.8, -3, -17, 15], [8, 4, 20, 10, 4.8, 3, 17, 14], [-8, 0, -24, 3, 5, -3, -21, 8], [8, 0, 24, 1, 5, 3, 21, 7], [-8, -3, -22, -8, 5, -3, -24, -3],
        [8, -3, 22, -10, 5, 3, 24, -5], [-6, -6, -17, -19, 5.2, -3, -20, -13], [6, -6, 15, -21, 5.2, 3, 19, -15], [-3, -8, -11, -24, 5, -2, -6, -23], [3, -8, 9, -26, 5, 2, 4, -23], [0, -8, -2, -28, 4.6, -2, 2, -25]],
      mechasTesta: [[-9.4, -17, -12.4, -2, 3], [-6, -18, -9, -8.6, 3], [-2.6, -18.4, -4.6, -10.4, 3], [0.8, -18.4, 0.6, -8, 3], [5, -18, 6, -11, 3], [9.4, -17, 12.4, -2.4, 3]],
      deLado: [[-7, 8, -15, 18, 4.8, 2, -10, 20], [-8, 4, -23, 11, 5, 4, -19, 15], [-8, 0, -26, 0, 5, 4, -24, 6], [-7, -4, -22, -14, 5.2, 4, -25, -8], [-4, -6, -14, -25, 5.2, 3, -18, -20], [1, -8, -3, -29, 5, 2, -8, -26], [5, -6, 7, -25, 5, 1.6, 2, -26], [8, -4, 15, -16, 4, 1.4, 12, -20]],
      mechasLado: [[5, -18, 10.4, -9, 3], [1.6, -17.6, 5.4, -9.4, 3], [-2.4, -15.6, -0.4, -3, 3], [-7, -14, -8, -1, 3.4], [-9.4, -12, -12, 2.6, 3.4]],
    },
    rosto: { dentro: 0.5, fora: 1, fecha: 0, boca: [[-3.2, -2.4], [0, -2.4], [3.2, -2.4]] },
    cicatriz: { // atravessada no peito
      frente: [[-11.4, -66.4], [-6, -63], [0.4, -61.4], [6.4, -58.4], [11.6, -57.8]], pontos: [[-8.6, -64.6], [-3, -62.4], [3.4, -60], [8.8, -58.2]],
      lado: [[3, -66], [6, -63], [8.6, -61.6], [11.4, -59.6]], doisLados: true,
    },
    roupa: { nome: "o colete", corte: true, barra: -42, aba: 14.4, gola: "baixa", mangas: false, ombreiras: true, costura: true },
    animacoes: ["folego", "cabelo", "rochas", "urso", "diario"],
  },
  tharion: {
    nome: "Tharion", posicao: "Batedor da equipe", alturaM: "1,87 m", idade: 16, peso: "120 kg", elemento: "Energia difusa", ser: "Sem forma certa", cor: "#b9c0d2",
    jeito: "O mais calado da equipe: pensa duas vezes antes de falar algo.",
    corpo: 0.785, cabeca: 0.8, altura: 0.812, brincos: null,
    paleta: cores({ pele: "#f5dccd", peleLuz: "#fff0e6", peleS: "#dbb2a0", peleS2: "#b58876", cic: "#c4525a", cicS: "#8f3640",
      linhaCab: "#15161c", cab: "#454853", cabS: "#30323b", cabS2: "#62667a", mec: "#d5dbe8", mecS: "#949bb0", olho: "#7d88a6", olhoLuz: "#e8eefc",
      laco: "#5c6070", lacoLuz: "#9096aa", lacoS: "#3c3f4c", linhaLaco: "#1b1c24", sob: "#4a4e5c", sobS: "#353844", sobS2: "#252730", sobLuz: "#6b7082", linhaSob: "#14151b", faixa: "#c6cdde", faixaS: "#8a91a6", calca: "#2a2b33", calcaLuz: "#454752", calcaS: "#191a20", tira: "#4a4d5a" }),
    cabelo: { alto: 0.56, grosso: 1.05, lado: -5, nuca: 0.35, coroa: "aabaaaabaa", franja: "aabaaa", tras: "aabaa", perfil: "abaaa", fios: [[1.4, 2.2]] },
    rosto: { dentro: 0.9, fora: 0.9, fecha: 1.4, boca: [[-2.6, -2], [0, -2.5], [2.8, -2]] },
    cicatriz: { // da base do pescoço ao começo do abdômen
      frente: [[1.4, -72.4], [-0.6, -67], [1.6, -61.6], [-0.4, -57], [1.2, -52.8], [0.2, -49]], pontos: [[0.4, -69.6], [0.6, -64.4], [0.6, -59.4], [0.4, -54.6]],
      lado: [[5.6, -73], [8.4, -67], [10, -61.6], [8.6, -56.4], [7.6, -52], [7.4, -49.4]], doisLados: true,
    },
    roupa: { nome: "o casaco", corte: true, barra: -22, aba: 18, gola: "alta", capuz: true },
    animacoes: ["folego", "cabelo", "energia", "espalha", "diario"],
  },
};
