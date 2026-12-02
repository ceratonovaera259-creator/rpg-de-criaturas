// Beta 4.0 · Parte 2: dia e noite.
// Um dia inteiro dura DIA_MS no relógio de verdade (conta a partir da hora do computador/celular,
// então continua de onde estava quando o jogo é aberto de novo). Por enquanto é só visual.
//   hora 0.00 → o sol nasce (leste) · 0.30 → meio-dia (sul) · 0.60 → o sol se põe (oeste)
//   0.60–1.00 → noite (a lua faz o mesmo caminho)

export const DIA_MS = 24 * 60 * 1000; // 24 minutos = 1 dia
const POE = 0.6;

export function hora() {
  return (Date.now() / DIA_MS + 0.08) % 1;
}

const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// noite: 0 (dia claro) → 1 (noite fechada) · crepusculo: 0 → 1 no nascer/pôr do sol
// astro: onde está o sol (de dia) ou a lua (de noite): azimute em radianos (0 = leste, PI/2 = sul) e altura 0..1
export function luz(h = hora()) {
  const x = h > 0.8 ? h - 1 : h; // o amanhecer passa da meia-noite do relógio (hora 1 → 0)
  const n = h > 0.8 || h < POE / 2
    ? 1 - suave(-0.03, 0.05, x)                 // amanhecendo
    : suave(POE - 0.05, POE + 0.03, h);         // anoitecendo
  const pertoNascer = Math.min(Math.abs(h), Math.abs(1 - h)), pertoPor = Math.abs(h - POE);
  const crepusculo = Math.max(0, 1 - Math.min(pertoNascer, pertoPor) / 0.06);
  const deDia = h < POE, p = deDia ? h / POE : (h - POE) / (1 - POE);
  return {
    noite: n,
    crepusculo,
    astro: { sol: deDia, az: p * Math.PI, alt: Math.sin(p * Math.PI) },
  };
}
