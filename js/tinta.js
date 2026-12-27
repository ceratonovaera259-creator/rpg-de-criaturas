// Pincel dos desenhos finos (finos.js, gente.js): formas sem borda borrada, direto nos pixels (funciona também fora da linha principal).
// A cor pode ser fixa ([r, g, b]) ou uma função (x, y) => cor, para dar textura; null não pinta.
export function h(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function ruido(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi, s), b = h(xi + 1, yi, s), c = h(xi, yi + 1, s), d = h(xi + 1, yi + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const pal = (...hs) => hs.map(rgb);
export const tom = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// tom da paleta (0 = mais escuro); o quebrado vira um pontilhado discreto entre os dois tons
export const escolhe = (p, i, x, y, s = 0) => p[Math.max(0, Math.min(p.length - 1, Math.floor(i + 0.32 + h(x, y, s + 90) * 0.36)))];

export class Tinta {
  constructor(w, alt) { this.w = w; this.h = alt; this.d = new Uint8ClampedArray(w * alt * 4); this.ox = 0; this.oy = 0; this.e = 1; }
  set(x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4;
    this.d[k] = c[0]; this.d[k + 1] = c[1]; this.d[k + 2] = c[2]; this.d[k + 3] = 255;
  }
  tem(x, y) { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  // as formas aceitam origem (ox, oy) e escala (e): a gente do mapa usa o mesmo molde em tamanhos diferentes
  ret(x, y, w, a, f) {
    const x0 = Math.round(this.ox + x * this.e), y0 = Math.round(this.oy + y * this.e), x1 = x0 + Math.max(1, Math.round(w * this.e)), y1 = y0 + Math.max(1, Math.round(a * this.e)), fn = typeof f === "function";
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.set(i, j, fn ? f((i - this.ox) / this.e, (j - this.oy) / this.e) : f);
  }
  poli(pts, f, so = false) {
    pts = pts.map(([x, y]) => [this.ox + x * this.e, this.oy + y * this.e]);
    const n = pts.length, ys = pts.map((p) => p[1]), fn = typeof f === "function";
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(this.h - 1, Math.ceil(Math.max(...ys))); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n]; if ((ay <= yc) !== (by <= yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - 0.5); x <= Math.ceil(xs[i + 1] - 0.5) - 1; x++) if (!so || this.tem(x, y)) this.set(x, y, fn ? f((x - this.ox) / this.e, (y - this.oy) / this.e) : f);
    }
  }
  el(cx, cy, rx, ry, f) {
    const X = this.ox + cx * this.e, Y = this.oy + cy * this.e, a = rx * this.e, b = ry * this.e, fn = typeof f === "function";
    for (let y = Math.floor(Y - b); y <= Y + b; y++) for (let x = Math.floor(X - a); x <= X + a; x++) if (((x + 0.5 - X) / a) ** 2 + ((y + 0.5 - Y) / b) ** 2 <= 1) this.set(x, y, fn ? f((x - this.ox) / this.e, (y - this.oy) / this.e) : f);
  }
  linha(x0, y0, x1, y1, c, e = 1) {
    const ax = this.ox + x0 * this.e, ay = this.oy + y0 * this.e, bx = this.ox + x1 * this.e, by = this.oy + y1 * this.e, n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let k = 0; k <= n; k++) for (let j = 0; j < e; j++) for (let i = 0; i < e; i++) this.set(ax + ((bx - ax) * k) / n + i - (e - 1) / 2, ay + ((by - ay) * k) / n + j - (e - 1) / 2, c);
  }
  // multiplica o que já está pintado (sombra < 1 < luz)
  escurece(x, y, w, a, fk) {
    for (let j = Math.max(0, Math.floor(y)); j < Math.min(this.h, y + a); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(this.w, x + w); i++) { const o = (j * this.w + i) * 4; if (!this.d[o + 3]) continue; const k = fk(i, j); this.d[o] *= k; this.d[o + 1] *= k; this.d[o + 2] *= k; }
  }
  sombra(pts, k) { this.poli(pts, (x, y) => { const o = (Math.floor(this.oy + y * this.e + 1e-6) * this.w + Math.floor(this.ox + x * this.e + 1e-6)) * 4; return [this.d[o] * k, this.d[o + 1] * k, this.d[o + 2] * k]; }, true); }
  contorno(c) {
    const o = this.d.slice(), w = this.w, cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < this.h && o[(y * w + x) * 4 + 3];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < w; x++) if (!cheio(x, y) && (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1))) this.set(x, y, c);
  }
  pronto() { return { w: this.w, h: this.h, cores: this.d }; }
}
