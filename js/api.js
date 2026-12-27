// Comunicação com o "cérebro" do jogo.
//
// - No computador (python3 servidor/main.py), as regras rodam no servidor em Python.
// - Na versão do celular (APK / site), a página vem com window.RPG_LOCAL = true e as
//   regras rodam aqui mesmo, no motor.js, com o save guardado no aparelho.
import { Motor } from "./motor.js";

async function req(metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const json = await r.json().catch(() => ({ erro: "Sem conexão com o servidor." }));
  if (!r.ok) throw new Error(json.erro || "Erro no servidor");
  return json;
}

let motor = null;
async function local(rota, corpo = {}) {
  motor ??= await Motor.carregar();
  try {
    return motor[rota](corpo);
  } catch (e) {
    throw new Error(e.message);
  }
}

export const LOCAL = !!window.RPG_LOCAL;

export const api = LOCAL ? {
  dados: () => local("rota_dados"),
  estado: () => local("rota_estado"),
  progresso: () => local("rota_progresso"),
  carregar: (progresso) => local("rota_carregar", { progresso }),
  novoJogo: (inicial) => local("rota_novo_jogo", { inicial }),
  mover: (direcoes) => local("rota_mover", { direcoes }),
  encontro: (especie, x, y) => local("rota_encontro", { especie, x, y }),
  batalha: (corpo) => local("rota_batalha", corpo),
  lider: (indice) => local("rota_lider", { indice }),
  bolsa: (corpo) => local("rota_bolsa", corpo),
  falar: (npc) => local("rota_falar", { npc }),
  aceitar: (id) => local("rota_missao", { aceitar: id }),
  foto: (alvos) => local("rota_foto", { alvos }),
  usarItem: (usar, criatura) => local("rota_item", { usar, criatura }),
  anotacoes: (corpo = {}) => local("rota_anotacoes", corpo),
  // a versão publicada mais nova: lida da internet, sem cache (é assim que o app descobre a atualização)
  versao: async () => (await fetch(`dados/versao.json?t=${Date.now()}`, { cache: "no-store" })).json(),
} : {
  dados: () => req("GET", "/api/dados"),
  estado: () => req("GET", "/api/estado"),
  progresso: () => req("GET", "/api/progresso"),
  carregar: (progresso) => req("POST", "/api/carregar", { progresso }),
  novoJogo: (inicial) => req("POST", "/api/novo-jogo", { inicial }),
  mover: (direcoes) => req("POST", "/api/mover", { direcoes }),
  encontro: (especie, x, y) => req("POST", "/api/encontro", { especie, x, y }),
  batalha: (corpo) => req("POST", "/api/batalha", corpo),
  lider: (indice) => req("POST", "/api/time/lider", { indice }),
  bolsa: (corpo) => req("POST", "/api/bolsa", corpo),
  falar: (npc) => req("POST", "/api/falar", { npc }),
  aceitar: (id) => req("POST", "/api/missao", { aceitar: id }),
  foto: (alvos) => req("POST", "/api/foto", { alvos }),
  usarItem: (usar, criatura) => req("POST", "/api/item", { usar, criatura }),
  anotacoes: (corpo = {}) => req("POST", "/api/anotacoes", corpo),
  salvarFoto: (imagem, lugar) => req("POST", "/api/foto-salvar", { imagem, lugar }),
  versao: () => req("GET", "/api/versao"),
};
