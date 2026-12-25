import { describe, it, expect } from 'vitest';
import { BANK } from '../src/exercises/bank';
import { checkNumeric } from '../src/exercises/check';
import { mulberry } from '../src/exercises/types';
import { TOPICS } from '../src/content/topics';

const nums = BANK.filter((e) => e.type === 'numeric') as Extract<(typeof BANK)[number], { type: 'numeric' }>[];
describe('Banco de ejercicios', () => {
  it('ids únicos y los 8 temas con los 3 niveles representados en conjunto', () => {
    expect(new Set(BANK.map((e) => e.id)).size).toBe(BANK.length);
    for (let n = 1; n <= 8; n++) expect(BANK.filter((e) => e.topic === n).length, `tema ${n}`).toBeGreaterThanOrEqual(5);
    for (const lv of ['basico', 'intermedio', 'avanzado']) expect(BANK.some((e) => e.level === lv), lv).toBe(true);
    for (const t of ['test', 'numeric', 'identify', 'error', 'build']) expect(BANK.some((e) => e.type === t), t).toBe(true);
  });
  it.each(nums.map((e) => [e.id, e] as const))('%s: 40 semillas → enunciado, solución y respuestas coherentes', (_id, e) => {
    for (let seed = 1; seed <= 40; seed++) {
      const p = e.gen(mulberry(seed)); expect(p.statement.length).toBeGreaterThan(10); expect(p.steps.length).toBeGreaterThan(0); expect(p.answers.length).toBeGreaterThan(0); expect(p.hint.length).toBeGreaterThan(5);
      for (const a of p.answers) { expect(Number.isFinite(a.value), `${e.id}#${seed}`).toBe(true); }
      // introducir los valores correctos (a 6 cifras) debe dar "todo correcto"
      expect(checkNumeric(p, p.answers.map((a) => String(Number(a.value.toPrecision(6))))).allOk, `${e.id}#${seed}`).toBe(true);
      // un error típico declarado nunca debe coincidir con la respuesta correcta (si no, no se podría distinguir)
      for (const w of p.wrong ?? []) { expect(w.idx).toBeLessThan(p.answers.length); expect(Math.abs(w.value - p.answers[w.idx].value) > 2 * (p.answers[w.idx].tol ?? 0.02) * Math.abs(p.answers[w.idx].value), `${e.id}#${seed} wrong==correct`).toBe(true); }
    }
  });
  it('explica el error típico y los errores de unidades', () => {
    const p = nums.find((e) => e.id === 't1-n-par')!.gen(mulberry(3)); const w = p.wrong![0];
    const c = checkNumeric(p, [String(w.value)]); expect(c.allOk).toBe(false); expect(c.notes[0].text).toBe(w.why);
    const k = checkNumeric(p, [String(p.answers[0].value * 1000)]); expect(k.notes[0].text).toMatch(/factor 1000/);
    expect(checkNumeric(p, ['hola']).notes[0].text).toMatch(/No entiendo/);
  });
  it('la solución de ejemplo se acepta con unidades escritas por el alumno', () => {
    const p = nums.find((e) => e.id === 't1-n-ohm')!.gen(mulberry(7)); const v = p.answers[0].value; expect(checkNumeric(p, [`${(v * 1000).toPrecision(5)} mA`]).allOk).toBe(true);
  });
});
