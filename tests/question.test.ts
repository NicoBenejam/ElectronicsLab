import { describe, it, expect } from 'vitest';
import { BANK } from '../src/exercises/bank';
import { makeQ, grade, emptyAns, answered } from '../src/exercises/question';
describe('Abstracción de preguntas', () => {
  it('toda pregunta no-construir se puede crear, y la respuesta correcta puntúa 1', () => {
    for (const ex of BANK.filter((e) => e.type !== 'build')) { const q = makeQ(ex, 5); expect(answered(q, emptyAns(q))).toBe(false);
      const right = ex.type === 'numeric' ? q.num!.answers.map((a) => String(Number(a.value.toPrecision(6)))) : ex.type === 'test' ? ex.quiz.correct : ex.type === 'identify' ? ex.correct : ex.type === 'error' ? ex.wrongIndex : null;
      const g = grade(q, right); expect(g.ok, ex.id).toBe(true); expect(g.frac).toBe(1); }
  });
  it('una respuesta incorrecta puntúa 0 y da explicación', () => {
    const t = makeQ(BANK.find((e) => e.id === 't1-t-1')!); const g = grade(t, 0); expect(g.ok).toBe(false); expect(g.explanation[0].length).toBeGreaterThan(5);
    const n = makeQ(BANK.find((e) => e.id === 't1-n-mixto')!, 9); const g2 = grade(n, [String(n.num!.answers[0].value), '999']); expect(g2.frac).toBe(0.5);
  });
  it('misma semilla → mismo problema (reproducible)', () => { const ex = BANK.find((e) => e.id === 't4-n-vc')!; expect(makeQ(ex, 3).num!.statement).toBe(makeQ(ex, 3).num!.statement); });
});
