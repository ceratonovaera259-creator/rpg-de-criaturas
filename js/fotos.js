// Guarda as fotos da câmera fora do jogo:
// - app do celular (APK 1.2+): na galeria, álbum "RPG de Criaturas" (ponte AppAndroid.salvarFoto)
// - computador: o servidor grava na pasta de fotos (Imagens/RPG de Criaturas)
// - navegador do celular: baixa o arquivo (o Android mostra na galeria, em Downloads)
import { api } from "./api.js";

const doApp = () => window.AppAndroid || /RPGdeCriaturasApp/.test(navigator.userAgent);

// Devolve o texto para mostrar embaixo da polaroide.
export async function guardarFoto(canvas, lugar) {
  const imagem = canvas.toDataURL("image/png");
  if (doApp()) {
    if (!window.AppAndroid?.salvarFoto) return "Instale o app novo (1.2) para guardar na galeria";
    const r = window.AppAndroid.salvarFoto(imagem.slice(imagem.indexOf(",") + 1), lugar);
    return r === "ok" ? "Guardada na galeria ✓" : r === "permissao" ? "Permita o acesso e tire de novo" : "Não consegui guardar na galeria";
  }
  if (api.salvarFoto) {
    try { return `Guardada em ${(await api.salvarFoto(imagem, lugar)).pasta} ✓`; }
    catch (e) { if (["localhost", "127.0.0.1"].includes(location.hostname)) return e.message; } // de outro aparelho: baixa nele
  }
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
  const a = document.createElement("a"), d = new Date(), z = (n) => String(n).padStart(2, "0");
  a.href = URL.createObjectURL(blob);
  a.download = `RPG de Criaturas ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())} ${lugar}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  return "Foto baixada no aparelho ✓";
}
