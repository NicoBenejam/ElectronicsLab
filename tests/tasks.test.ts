import { describe, it, expect } from 'vitest';
import { TASKS, evaluate, taskById } from '../src/lab/tasks';
import { EXAMPLES, P, loop } from '../src/lab/examples';
import { Doc } from '../src/lab/model';

const ex = (id: string): Doc => JSON.parse(JSON.stringify(EXAMPLES.find((e) => e.id === id)!.doc));
const withProps = (d: Doc, id: string, props: Record<string, number | string>): Doc => ({ ...d, parts: d.parts.map((p) => (p.id === id ? { ...p, props: { ...p.props, ...props } } : p)) });
const SOL: Record<string, Doc> = {
  serie: loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('R2', 'r', 10, 4, 1, { R: 2000 })),
  divisor: loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 7000 }), P('R2', 'r', 10, 4, 1, { R: 5000 })),
  'rc-tau': loop(P('V1', 'vdc', 0, 4, 1, { V: 5 }), P('R1', 'r', 5, 0, 0, { R: 2000 }), P('C1', 'c', 10, 4, 1, { C: 1e-6 })),
  'diodo-on': ex('diodo'), 'bjt-activa': ex('bjt-amp'), 'bjt-sat': ex('bjt-sw'), 'led-ok': ex('led'), 'zener-reg': ex('zener'),
  r10ma: loop(P('V1', 'vdc', 0, 4, 1, { V: 5 }), P('R1', 'r', 5, 0, 0, { R: 200 }), P('R2', 'r', 10, 4, 1, { R: 300 })),
  'rl-tau': loop(P('V1', 'vdc', 0, 4, 1, { V: 10 }), P('R1', 'r', 5, 0, 0, { R: 100 }), P('L1', 'l', 10, 4, 1, { L: 0.1 })),
  'res-1k': withProps(withProps(withProps(ex('rlc-ac'), 'VS', { freq: 1000 }), 'L1', { L: 0.02533 }), 'C1', { C: 1e-6 }),
  'rect-filtro': withProps(ex('rect-c'), 'C1', { C: 2.2e-4 }),
};
describe('Tareas de construcción y retos: la solución de referencia pasa todas las comprobaciones', () => {
  it.each(TASKS.map((t) => [t.id]))('%s', (id) => { const r = evaluate(taskById(id)!, SOL[id]); expect(r.items.filter((i) => !i.ok).map((i) => i.text), id).toEqual([]); expect(r.ok).toBe(true); expect(r.score).toBeGreaterThanOrEqual(taskById(id)!.points); });
});
describe('y una solución incorrecta falla con explicación', () => {
  it('lazo vacío / sin tierra', () => { const r = evaluate(taskById('serie')!, { parts: [], wires: [] }); expect(r.ok).toBe(false); expect(r.items.some((i) => !i.ok)).toBe(true); });
  it('divisor con 6k/6k da 6 V', () => { const r = evaluate(taskById('divisor')!, loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 6000 }), P('R2', 'r', 10, 4, 1, { R: 6000 }))); expect(r.ok).toBe(false); expect(r.items.find((i) => /5 V/.test(i.text))!.ok).toBe(false); });
  it('RC con 5τ = 5 ms no vale para 10 ms', () => { const d = SOL['rc-tau']; expect(evaluate(taskById('rc-tau')!, { ...d, parts: d.parts.map((p) => (p.id === 'R1' ? { ...p, props: { ...p.props, R: 1000 } } : p)) }).ok).toBe(false); });
  it('diodo invertido no conduce', () => { const d = ex('diodo'); expect(evaluate(taskById('diodo-on')!, { ...d, parts: d.parts.map((p) => (p.id === 'D1' ? { ...p, rot: 3 } : p)) }).ok).toBe(false); });
  it('resistencias en paralelo no cuentan como serie', () => { const d = loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('R2', 'r', 10, 4, 1, { R: 2000 })); expect(evaluate(taskById('serie')!, { ...d, parts: d.parts.map((p) => (p.id === 'V1' ? { ...p, props: { ...p.props, V: 10 } } : p)) }).ok).toBe(false); });
  it('bono por usar pocos componentes', () => { expect(evaluate(taskById('serie')!, SOL.serie).score).toBe(125); });
});
