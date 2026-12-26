// Pincel dos personagens e dos seres dos elementos: formas que viram pixel art fina (1 ponto = 1 pixel da tela).
// Medidas: x = 0 é o meio do desenho, y = 0 é o chão e para cima é negativo.
export const W = 90, H = 116, X0 = 45, Y0 = 110; // tamanho do quadro de um personagem e onde ficam os pés

// tamanho final: as medidas das peças são um pouco maiores que os pixels. Cada personagem tem a própria altura e largura
let KX = 0.86, KY = 0.86;
export function medida(kx, ky = KY) { KX = kx; KY = ky; }

// cores: um nome da paleta em uso ("pele", "cab"...) ou direto "#rrggbb"
const paraNum = (hex) => 0xff000000 + parseInt(hex.slice(1), 16);
let num = {};
const soltas = new Map();
export const criarPaleta = (cores) => Object.fromEntries(Object.entries(cores).map(([k, v]) => [k, paraNum(v)]));
export function usarPaleta(p) { num = p; }
function valor(cor) {
  if (cor[0] !== "#") return num[cor];
  let v = soltas.get(cor);
  if (v === undefined) soltas.set(cor, v = paraNum(cor));
  return v;
}

// passa o desenho para um canvas
export function paraCanvas({ w, h, d }, c = document.createElement("canvas")) {
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d"), im = g.createImageData(w, h), v = new Uint8ClampedArray(im.data.buffer);
  for (let i = 0; i < d.length; i++) if (d[i]) { v[i * 4] = (d[i] >> 16) & 255; v[i * 4 + 1] = (d[i] >> 8) & 255; v[i * 4 + 2] = d[i] & 255; v[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  return c;
}

// ---------- pintor: formas sem borda borrada, contorno por camada ----------
export class Camada {
  constructor(w = W, h = H, x0 = X0, y0 = Y0) { this.w = w; this.h = h; this.x0 = x0; this.pe = y0; this.d = new Uint32Array(w * h); this.y0 = h; this.y1 = -1; } // y0..y1: linhas usadas
  // preenche um polígono; so: só pinta onde já tem desenho (sombra e luz não vazam)
  poli(cor, pts, so = false) {
    const v = valor(cor), n = pts.length;
    pts = pts.map(([x, y]) => [x * KX, y * KY]);
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    this.y0 = Math.max(0, Math.min(this.y0, Math.floor(y0 + this.pe))); this.y1 = Math.min(this.h - 1, Math.max(this.y1, Math.ceil(y1 + this.pe)));
    for (let y = Math.max(0, Math.floor(y0 + this.pe)); y <= Math.min(this.h - 1, Math.ceil(y1 + this.pe)); y++) {
      const yc = y + 0.5 - this.pe, xs = [];
      for (let i = 0; i < n; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
        if ((ay <= yc) !== (by <= yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.max(0, Math.ceil(xs[i] + this.x0 - 0.5)); x <= Math.min(this.w - 1, Math.ceil(xs[i + 1] + this.x0 - 0.5) - 1); x++) { const k = y * this.w + x; if (!so || this.d[k]) this.d[k] = v; }
    }
  }
  forma(cor, pts, so) { this.poli(cor, curva(pts), so); } // contorno arredondado
  som(cor, pts) { this.poli(cor, curva(pts), true); }      // sombra ou luz, só por dentro
  el(cor, x, y, rx, ry, so) { const p = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832; p.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]); } this.poli(cor, p, so); }
  ponto(cor, x, y, w = 1, h = 1, so = false) {
    x *= KX; y *= KY; this.y0 = Math.max(0, Math.min(this.y0, Math.round(y + this.pe))); this.y1 = Math.min(this.h - 1, Math.max(this.y1, Math.round(y + this.pe) + h));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = Math.round(x + this.x0) + i, Y = Math.round(y + this.pe) + j, k = Y * this.w + X; if (X >= 0 && X < this.w && Y >= 0 && Y < this.h && (!so || this.d[k])) this.d[k] = valor(cor); } }
  traco(cor, pts, so = true) { // linha fina
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let k = 0; k <= n; k++) this.ponto(cor, ax + ((bx - ax) * k) / n - 0.5, ay + ((by - ay) * k) / n - 0.5, 1, 1, so);
    }
  }
  contorno(cor) {
    const o = this.d.slice(), v = valor(cor);
    this.y0 = Math.max(0, this.y0 - 1); this.y1 = Math.min(this.h - 1, this.y1 + 1);
    for (let y = this.y0; y <= this.y1; y++) for (let x = 0; x < this.w; x++) {
      const k = y * this.w + x;
      if (!o[k] && ((x && o[k - 1]) || (x < this.w - 1 && o[k + 1]) || (y && o[k - this.w]) || (y < this.h - 1 && o[k + this.w]))) this.d[k] = v;
    }
  }
  sobre(c) { this.y0 = Math.min(this.y0, c.y0); this.y1 = Math.max(this.y1, c.y1); for (let k = c.y0 * this.w; k < (c.y1 + 1) * this.w; k++) if (c.d[k]) this.d[k] = c.d[k]; }
}
export function curva(p) { // Catmull-Rom fechada
  const r = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, u = t * t, q = u * t;
      r.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * q)));
    }
  }
  return r;
}
export const vira = (s, pts) => pts.map(([x, y]) => [x * s, y]);
// uma camada com contorno próprio, colada no desenho
export function parte(base, cor, fn) { const c = new Camada(base.w, base.h, base.x0, base.pe); fn(c); c.contorno(cor); base.sobre(c); }
