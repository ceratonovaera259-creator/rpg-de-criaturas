// Sprite pixel art do Yanjiro Nogmoto Korotsume, capitão dos Bestiais
// (20x24, ampliado pela escala; no mapa, 3x). 1,98 m e 150 kg de músculo: os ombros e os braços
// passam um pouco para os lados do tile, e a cabeça passa para o tile de cima. Os pés ficam na base do tile.
// Cada letra é uma cor da PALETA; "." é transparente. Linhas de 16 são centralizadas na largura de 20.

export const PALETA = {
  K: "#1f1a24",                              // contorno
  W: "#f6f4f0", w: "#cdc6da",                // cabelo branco
  R: "#e0383e", Y: "#f5c836", U: "#8a55d0", // pontas: vermelho, amarelo e roxo (o preto é o contorno)
  S: "#f8e1d2", s: "#deb9a6",                // pele clara (s: sombra dos músculos)
  E: "#ffd83a",                              // olhos amarelo brilhante
  C: "#d4545c", c: "#d4545c",                // cicatriz ("c": só aparece do lado esquerdo dele)
  J: "#f5c836", Q: "#8a55d0",                // brincos amarelo e roxo (orelha direita)
  P: "#2a2830",                              // calça preta fosca
  L: "#f26a2c", l: "#b8471e",                // laço de capitão
  Z: "#d9b878", z: "#8e2a2a",                // zori (chinelo japonês): sola de palha e tira
  O: "#eeecf4", o: "#c3bdd2", V: "#7b48c4",  // sobretudo branco com faixas roxas
};

const LARGURA = 20, ALTURA = 24;
const centralizar = (l) => {
  const sobra = LARGURA - l.length;
  return ".".repeat(Math.floor(sobra / 2)) + l + ".".repeat(Math.ceil(sobra / 2));
};
const vazio = (n) => Array(n).fill(".".repeat(LARGURA));

// Pontas espetadas: da base para a ponta, vermelho, amarelo, roxo e preto (o próprio contorno).
const CABELO_TOPO = [
  "...K...KK...K...",
  "..KUK.KUUK.KUK..",
  "..KYKKKYYKKKYK..",
  ".KKRWWWRRWWWRKK.",
  "KUYRWWWWWWWWRYUK",
  ".KKWWwWWWWwWWKK.",
  ".KUYRWWWWWWRYUK.",
];

// ---------- Pernas (linhas 18 a 23): coxas grossas, mãos fechadas ao lado ----------
const PERNAS_FRENTE = {
  parado: [
    ".KSsKPPPPLlPPPPKsSK.",
    "....KPPPPLPPPPPK....",
    "....KPPPPlPPPPPK....",
    "....KPPPPKKPPPPK....",
    "....KSzSSKKSSzSK....",
    "....KZZZZKKZZZZK....",
  ],
  passoA: [
    ".KSsKPPPPLlPPPPKsSK.",
    "....KPPPPLPPPPPK....",
    "....KPPPPlPPPPPK....",
    "....KPPPPKKSSzSK....",
    "....KSzSSKKZZZZK....",
    "....KZZZZK.KKKK.....",
  ],
};
PERNAS_FRENTE.passoB = [...PERNAS_FRENTE.passoA.slice(0, 3), ...PERNAS_FRENTE.passoA.slice(3).map(espelhar)];

const PERNAS_COSTAS = Object.fromEntries(Object.entries(PERNAS_FRENTE).map(([k, v]) => [k, [
  ".KSsKPPPPPPPPPPKsSK.",
  "....KPPPPPPPPPPK....",
  "....KPPPPPPPPPPK....",
  ...v.slice(3).map((l) => l.replaceAll("z", "S")), // de costas não se vê a tira do zori
]]));

const PERNAS_LADO = {
  parado: [
    ".....KPPsSSsPLK.....",
    ".....KPPPPPPPlK.....",
    ".....KPPPPPPPPK.....",
    ".....KPPPKPPPPK.....",
    ".....KSzSKKSzSSK....",
    ".....KZZZKKZZZZZK...",
  ],
  passoA: [
    ".....KPPsSSsPLK.....",
    ".....KPPPPPPPlK.....",
    "....KPPPPKPPPPPK....",
    "....KPPPK.KPPPPK....",
    "...KSzSSK.KSSzSSK...",
    "...KZZZZK.KZZZZZZK..",
  ],
};
PERNAS_LADO.passoB = PERNAS_LADO.passoA;

const DIRECOES = {
  baixo: {
    pernas: PERNAS_FRENTE,
    topo: [
      ...CABELO_TOPO,
      "..KWKSKSSKSKWK..",
      "..KWKSESSESKWK..",
      ".KYRKsSSSSsKRYK.",
      "..KK.KsSSsK.KK..",
      ".....KKsSSSCsKK.....", // pescoço grosso e trapézio
      ".KKSSSSSSSSCSSSSSKK.", // ombros largos
      "KSSSsSSSSSCSSSSsSSSK", // deltoides e peitoral
      "KSSsKsssssCssssKsSSK", // bíceps e a sombra embaixo do peitoral
      ".KSsKSSSSssCSSSKsSK.", // cotovelo e abdômen
      "KSSsKSSsSssSCSSKsSSK", // antebraço (maior que o bíceps) e abdômen
      "KSSsKLLLLLLLLLLKsSSK", // laço de capitão
    ],
    sobretudo: [
      ...vazio(11),
      ".....KOK....KOK.....",
      ".KOOOOOV....VOOOOOK.",
      "KOOOOOV......VOOOOOK",
      "KOOoOOV......VOOoOOK",
      ".KOoOOV......VOOoOK.",
      "KOOoOOV......VOOoOOK",
      "KVVVOOV......VOOVVVK",
      ".KSsKOV......VOKsSK.",
      "....KOV......VOK....",
      "....KOV......VOK....",
      "....KOK......KOK....",
    ],
  },
  cima: {
    pernas: PERNAS_COSTAS,
    topo: [
      ...CABELO_TOPO,
      "..KWWWWWWWWWWK..",
      "..KWwWWWWWWwWK..",
      ".KYRKWWWWWWKRYK.",
      "..KKKWwWWwWKKK..",
      ".....KsWWWWWWsK.....",
      ".KKSSSSWWWWWWSSSSKK.",
      "KSSSsSSSSwwSSSSsSSSK", // costas largas
      "KSSsKSsSSssSSsSKsSSK",
      ".KSsKsSSSssSSSsKsSK.", // dorsais em V e a linha da coluna
      "KSSsKSSSSssSSSSKsSSK",
      "KSSsKLLLLLLLLLLKsSSK",
    ],
    sobretudo: [
      ...vazio(12),
      ".KOOOOO......OOOOOK.",
      "KOOOOOOOO..OOOOOOOOK",
      "KOOoOOOOOOOOOOOOoOOK",
      ".KOoOOOOOOOOOOOOoOK.",
      "KOOoOOOOOOOOOOOOoOOK",
      "KVVVOOOOOOOOOOOOVVVK",
      ".KSsKOOOOOOOOOOKsSK.",
      "....KOOOOOOOOOOK....",
      "....KOOOOoOOOOOK....",
      "....KKKKKKKKKKKK....",
    ],
  },
  direita: {
    pernas: PERNAS_LADO,
    topo: [
      "...K..K.........",
      "..KUKKUK..K.....",
      ".KYYKUYYKKUK....",
      "KUYRWWRRWYRK....",
      ".KKRWWWWWWWWKK..",
      "KUYRWWWWWWWWWRK.",
      ".KKRWWWWWWKKKK..",
      "KUYRWWWKSSSKSK..",
      ".KYRWWWSsSSESSK.",
      "..KRWWWJSSSSSK..",
      "..KKKWKQKsSSK...",
      ".......KSSSSK.......",
      "......KSSSSSSSK.....",
      ".....KSSsSSsSScK....", // ombro e peito estufado
      ".....KSSsSSsSscK....",
      ".....KSSSsSsSSK.....", // cotovelo
      ".....KSsSSSSsSK.....", // antebraço grosso
      ".....KLsSSSSsLK.....",
    ],
    sobretudo: [
      ...vazio(11),
      "......KOK...........",
      ".....KOOOOOOV.......",
      "....KOOOoOOOV.......",
      "....KOOOoOOOV.......",
      "....KOOOoOOOV.......",
      "....KOOOoOOOV.......",
      "....KOOVVVVOV.......",
      "....KOOO....V.......",
      "....KOOOOOOOV.......",
      "....KOOOOOOOK.......",
      "....KKKKKKKKK.......",
    ],
  },
};

// Todas as linhas com a mesma largura
for (const d of Object.values(DIRECOES)) {
  d.topo = d.topo.map(centralizar);
  d.sobretudo = d.sobretudo.map(centralizar);
  for (const k of Object.keys(d.pernas)) d.pernas[k] = d.pernas[k].map(centralizar);
}

// Virado para a esquerda vemos o lado esquerdo dele: aparece a cicatriz e somem os brincos.
const lado = (linhas) => linhas.map((l) => espelhar(l).replace(/[JQ]/g, "W"));
DIRECOES.esquerda = {
  topo: lado(DIRECOES.direita.topo),
  sobretudo: lado(DIRECOES.direita.sobretudo),
  pernas: Object.fromEntries(Object.entries(PERNAS_LADO).map(([k, v]) => [k, v.map(espelhar)])),
};

function espelhar(linha) {
  return [...linha].reverse().join("");
}

/** Monta a grade 20x24 de letras de um quadro (usada também para conferir o desenho fora do navegador). */
export function grade(dir, pose, piscando = false, sobretudo = false) {
  const d = DIRECOES[dir];
  const linhas = [...d.topo, ...d.pernas[pose]].map((l) => [...l]);
  if (sobretudo) {
    d.sobretudo.forEach((l, y) => [...l].forEach((ch, x) => { if (ch !== ".") linhas[y][x] = ch; }));
  }
  return linhas.map((l) => l.map((ch) => {
    if (piscando && ch === "E") return "S";
    if (ch === "c" && dir === "direita") return "S";
    return ch;
  }).join(""));
}

const cache = new Map();

function quadro(dir, pose, piscando, sobretudo) {
  const chave = `${dir}|${pose}|${piscando}|${sobretudo}`;
  if (cache.has(chave)) return cache.get(chave);
  const c = document.createElement("canvas");
  c.width = LARGURA; c.height = ALTURA;
  const ctx = c.getContext("2d");
  grade(dir, pose, piscando, sobretudo).forEach((linha, y) => {
    [...linha].forEach((ch, x) => {
      if (ch === ".") return;
      ctx.fillStyle = PALETA[ch];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  cache.set(chave, c);
  return c;
}

/**
 * Desenha o personagem com os pés na base do tile cujo canto superior esquerdo é (px, py).
 * pose: "parado" | "passoA" | "passoB"
 */
export function desenharPersonagem(ctx, px, py, dir, pose, piscando, escala = 2, sobretudo = false) {
  const e = escala;
  ctx.fillStyle = "rgba(0,0,0,.28)"; // sombra em pixel art
  ctx.fillRect(px + 3 * e, py + 14 * e, 10 * e, 2 * e);
  ctx.fillRect(px + 2 * e, py + 14.5 * e, 12 * e, e);
  ctx.imageSmoothingEnabled = false;
  const dx = (LARGURA - 16) / 2;
  ctx.drawImage(quadro(dir, pose, piscando, sobretudo), px - dx * e, py - 8 * e, LARGURA * e, ALTURA * e);
}
