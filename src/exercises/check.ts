import { NumProblem } from './types';
import { parseEng } from '../lab/eng';
export interface Check { ok: boolean[]; allOk: boolean; fraction: number; notes: { idx: number; text: string; tag?: string }[] }
const near = (x: number, v: number, tol: number) => (v === 0 ? Math.abs(x) < 1e-12 : Math.abs(x - v) <= tol * Math.abs(v));
/** Corrige las respuestas escritas por el alumno y explica los errores típicos conocidos */
export function checkNumeric(p: NumProblem, inputs: string[]): Check {
  const vals = inputs.map(parseEng); const ok = p.answers.map((a, i) => Number.isFinite(vals[i]) && near(vals[i], a.value, a.tol ?? 0.02)); const notes: Check['notes'] = [];
  p.answers.forEach((a, i) => {
    if (ok[i]) return;
    if (inputs[i]?.trim() === '') { notes.push({ idx: i, text: `Falta la respuesta de ${a.label}.` }); return; }
    if (!Number.isFinite(vals[i])) { notes.push({ idx: i, text: `No entiendo «${inputs[i]}» como número. Escribe por ejemplo 4.3m, 2k2 o 0,0043.` }); return; }
    const w = p.wrong?.find((x) => x.idx === i && near(vals[i], x.value, 0.02));
    if (w) notes.push({ idx: i, text: w.why, tag: w.tag });
    else {
      const r = vals[i] / a.value;
      const hint = r > 900 && r < 1100 ? ' Parece un error de unidades (un factor 1000): revisa los prefijos (m, k, µ).' : r > 0.00095 && r < 0.00105 ? ' Parece un error de unidades (un factor 1000): revisa los prefijos (m, k, µ).' : r < 0 ? ' El signo no coincide: revisa los sentidos de referencia.' : '';
      notes.push({ idx: i, text: `El valor de ${a.label} no coincide.${hint} Revisa la fórmula y las unidades (convierte todo a unidades base antes de operar).`, tag: undefined });
    }
  });
  return { ok, allOk: ok.every(Boolean), fraction: ok.filter(Boolean).length / Math.max(1, ok.length), notes };
}
