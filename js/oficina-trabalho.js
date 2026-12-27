// Roda fora da linha principal do jogo: monta os modelos pedidos pela oficina.js.
import { montarBicho, voador } from "./bichos3d.js";
import { montarSer } from "./seres3d.js";
import { montarDragao } from "./dragoes3d.js";
import { retratar } from "./retrato.js";

const FAZ = { bicho: montarBicho, voador, ser: montarSer, dragao: montarDragao, retrato: (tipo, args, op) => retratar(() => FAZ[tipo](...args), op) };
onmessage = ({ data: { n, tipo, args } }) => {
  let modelo = null;
  try { modelo = FAZ[tipo](...args); } catch (e) { console.warn("modelo", tipo, args, e); }
  postMessage({ n, modelo });
};
