const P: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
/** Interpreta "4k7", "10u", "2.2 kΩ", "4,3 mA", "1e-3", "0,5ms". Devuelve NaN si no es válido. */
export function parseEng(s: string): number {
  const t = s.trim().replace(/,/g, '.').replace(/\s+/g, '').replace(/−/g, '-');
  const m4 = t.match(/^(\d+)([pnuµmkKMG])(\d+)(?:Ω|ohms?|F|H|V|A|W|Hz|s)?$/); // 4k7
  if (m4) return parseFloat(`${m4[1]}.${m4[3]}`) * P[m4[2]];
  const m = t.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([pnuµmkKMG])?(?:Ω|ohms?|F|H|VAr|VA|V|A|W|Hz|rad\/s|s|°)?$/i);
  if (!m) return NaN;
  return parseFloat(m[1]) * (m[2] ? P[m[2]] ?? (m[2] === 'g' ? 1e9 : 1) : 1);
}
const PRE: [number, string][] = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
/** 0.0125 A → "12.5 mA" */
export function fmt(v: number, unit = '', digits = 3): string {
  if (!isFinite(v)) return `${v > 0 ? '' : '−'}∞ ${unit}`.trim();
  if (Math.abs(v) < 1e-15) return `0 ${unit}`.trim();
  const a = Math.abs(v); const [f, p] = PRE.find(([s]) => a >= s * 0.9995) ?? PRE[PRE.length - 1];
  const x = v / f; const s = Number(x.toPrecision(digits)).toString().replace('-', '−');
  return `${s} ${p}${unit}`.trim();
}
