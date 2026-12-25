export interface Cx { re: number; im: number }
export const cx = (re: number, im = 0): Cx => ({ re, im });
export const ZERO: Cx = { re: 0, im: 0 };
export const add = (a: Cx, b: Cx): Cx => ({ re: a.re + b.re, im: a.im + b.im });
export const sub = (a: Cx, b: Cx): Cx => ({ re: a.re - b.re, im: a.im - b.im });
export const mul = (a: Cx, b: Cx): Cx => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export const div = (a: Cx, b: Cx): Cx => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
export const abs = (a: Cx) => Math.hypot(a.re, a.im);
/** Argumento en grados */
export const argDeg = (a: Cx) => (Math.atan2(a.im, a.re) * 180) / Math.PI;
export const polar = (mag: number, deg: number): Cx => ({ re: mag * Math.cos((deg * Math.PI) / 180), im: mag * Math.sin((deg * Math.PI) / 180) });
export const neg = (a: Cx): Cx => ({ re: -a.re, im: -a.im });

export class SingularCircuitError extends Error {
  constructor(msg: string) { super(msg); this.name = 'SingularCircuitError'; }
}

/** Eliminación gaussiana con pivote parcial sobre números complejos. */
export function solveLinear(A: Cx[][], b: Cx[]): Cx[] {
  const n = b.length;
  const M = A.map((r, i) => [...r.map((x) => ({ ...x })), { ...b[i] }]);
  for (let c = 0; c < n; c++) {
    let p = c, best = abs(M[c][c]);
    for (let r = c + 1; r < n; r++) { const v = abs(M[r][c]); if (v > best) { best = v; p = r; } }
    if (best < 1e-13) {
      throw new SingularCircuitError(
        'El circuito no se puede resolver (sistema singular). Causas habituales: bucle de fuentes de tensión, ' +
        'fuente de corriente sin camino de retorno (o en serie con un circuito abierto), inductor/fuente en cortocircuito, ' +
        'o falta de conexión a tierra.');
    }
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = div(M[r][c], M[c][c]);
      if (f.re === 0 && f.im === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] = sub(M[r][k], mul(f, M[c][k]));
    }
  }
  const x: Cx[] = new Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s = sub(s, mul(M[r][k], x[k]));
    x[r] = div(s, M[r][r]);
  }
  return x;
}
