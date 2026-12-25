import { describe, it, expect } from 'vitest';
import { TOPICS, allLessonIds } from '../src/content/topics';
import { LESSONS } from '../src/content/lessons';
import { FORMULAS, formulaById } from '../src/content/formulas';
import { EXAMPLES } from '../src/lab/examples';
const EXP = new Set(['ohm', 'divisor', 'rc', 'rl', 'diodo', 'bjt', 'rlc', ...EXAMPLES.map((e) => 'lab:' + e.id)]);
describe('Contenido didáctico coherente', () => {
  it('las 34 lecciones del temario tienen contenido', () => { for (const id of allLessonIds()) expect(LESSONS[id], id).toBeDefined(); expect(allLessonIds()).toHaveLength(34); });
  it('cada lección apunta a fórmulas y experimentos que existen', () => { for (const l of Object.values(LESSONS)) { for (const f of l.formulas) expect(formulaById(f), `${l.id}:${f}`).toBeDefined(); expect(EXP.has(l.experiment!), `${l.id}:${l.experiment}`).toBe(true); expect(l.check.correct).toBeLessThan(l.check.options.length); expect(l.example.steps.length).toBeGreaterThan(0); } });
  it('el tema de cada lección coincide con el del temario', () => { for (const t of TOPICS) for (const m of t.lessons) expect(LESSONS[m.id].topic).toBe(t.n); });
  it('formulario: ids únicos, ocho temas cubiertos, todas con ejemplo', () => { const ids = FORMULAS.map((f) => f.id); expect(new Set(ids).size).toBe(ids.length); for (let n = 1; n <= 8; n++) expect(FORMULAS.some((f) => f.topic === n)).toBe(true); for (const f of FORMULAS) expect(f.example?.steps.length, f.id).toBeGreaterThan(0); });
});
