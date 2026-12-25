export interface Measure { vmax: number; vmin: number; vpp: number; mean: number; rms: number; period?: number; freq?: number; window: [number, number] }
/** Instantes de cruce ascendente del nivel `lvl` (interpolación lineal). */
export function risingCrossings(t: number[], y: number[], lvl: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < y.length; i++) if (y[i - 1] < lvl && y[i] >= lvl) out.push(t[i - 1] + ((lvl - y[i - 1]) / (y[i] - y[i - 1])) * (t[i] - t[i - 1]));
  return out;
}
/** Medidas del osciloscopio. Si la señal es periódica, se miden los últimos periodos completos (régimen permanente). */
export function measure(t: number[], y: number[]): Measure {
  const n = y.length; if (n < 2) return { vmax: y[0] ?? 0, vmin: y[0] ?? 0, vpp: 0, mean: y[0] ?? 0, rms: Math.abs(y[0] ?? 0), window: [t[0] ?? 0, t[0] ?? 0] };
  let lo = Infinity, hi = -Infinity; for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v; }
  let period: number | undefined, win: [number, number] = [t[0], t[n - 1]];
  if (hi - lo > 1e-9 * Math.max(1, Math.abs(hi), Math.abs(lo))) {
    const lvl = (hi + lo) / 2, c = risingCrossings(t, y, lvl);
    if (c.length >= 3) { const K = Math.min(c.length - 1, 4); const T = (c[c.length - 1] - c[c.length - 1 - K]) / K;
      const devs = c.slice(-K - 1).map((x, i, a) => (i ? x - a[i - 1] : T)); // ¿periodos regulares?
      if (devs.every((d) => Math.abs(d - T) < 0.05 * T)) { period = T; win = [c[c.length - 1 - K], c[c.length - 1]]; } }
  }
  // integración trapezoidal sobre la ventana
  let s = 0, s2 = 0, w = 0, vmax = -Infinity, vmin = Infinity;
  for (let i = 1; i < n; i++) {
    const a = Math.max(t[i - 1], win[0]), b = Math.min(t[i], win[1]); if (b <= a) continue;
    const f = (x: number) => y[i - 1] + ((y[i] - y[i - 1]) * (x - t[i - 1])) / (t[i] - t[i - 1]);
    const ya = f(a), yb = f(b), dt = b - a; s += ((ya + yb) / 2) * dt; s2 += ((ya * ya + ya * yb + yb * yb) / 3) * dt; w += dt; vmax = Math.max(vmax, ya, yb); vmin = Math.min(vmin, ya, yb);
  }
  if (w === 0) return { vmax: hi, vmin: lo, vpp: hi - lo, mean: y[n - 1], rms: Math.abs(y[n - 1]), window: win };
  return { vmax, vmin, vpp: vmax - vmin, mean: s / w, rms: Math.sqrt(s2 / w), period, freq: period ? 1 / period : undefined, window: win };
}
/** Desfase de B respecto a A en grados (positivo = B adelanta a A). Usa cruces ascendentes por la media de cada señal. */
export function phaseDiff(t: number[], a: number[], b: number[]): number | undefined {
  const ma = measure(t, a), mb = measure(t, b); if (!ma.period || !mb.period) return undefined;
  const T = ma.period, la = (ma.vmax + ma.vmin) / 2, lb = (mb.vmax + mb.vmin) / 2;
  const ca = risingCrossings(t, a, la), cb = risingCrossings(t, b, lb); if (ca.length < 2 || cb.length < 2) return undefined;
  const ref = ca[ca.length - 1]; let best = Infinity;
  for (const x of cb) { let d = ref - x; d -= Math.round(d / T) * T; if (Math.abs(d) < Math.abs(best)) best = d; }
  return (best / T) * 360;
}
