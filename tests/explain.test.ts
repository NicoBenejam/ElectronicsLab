import { describe, it, expect } from 'vitest';
import { explain, nodal } from '../src/lab/explain';
import { EXAMPLES } from '../src/lab/examples';
import { Circuit, solveDC, solveLinear, cx } from '../src/engine';

const R = (id: string, a: string, b: string, R: number) => ({ id, type: 'R' as const, n: [a, b], p: { R } });
const V = (id: string, a: string, b: string, V: number) => ({ id, type: 'V' as const, n: [a, b], p: { kind: 'dc', V } });
const I = (id: string, a: string, b: string, I: number) => ({ id, type: 'I' as const, n: [a, b], p: { kind: 'dc', I } });
const solveNodal = (c: Circuit) => { const nd = nodal({ circuit: c })!; const x = solveLinear(nd.As.map((r) => r.map((v) => cx(v))), nd.Bs.map((v) => cx(v))); const ref = solveDC(c); nd.free.forEach((r, i) => void r); return { nd, x, ref }; };
const text = (id: string) => { const e = EXAMPLES.find((x) => x.id === id)!; return explain(e.doc).map((s) => [s.title, ...s.body, ...(s.tex ?? [])].join(' ')).join('\n'); };

describe('Ecuaciones por nudos del explicador = solución del motor', () => {
  it('dos fuentes a tierra: 1 incógnita, 3 mS·V = 15 mA', () => {
    const c: Circuit = { components: [V('V1', 'a', '0', 10), R('R1', 'a', 'x', 1000), R('R2', 'x', '0', 1000), R('R3', 'y', 'x', 1000), V('V2', 'y', '0', 5)] };
    const { nd, x } = solveNodal(c); expect(nd.As[0][0]).toBeCloseTo(3e-3, 9); expect(nd.Bs[0]).toBeCloseTo(15e-3, 9); expect(x[0].re).toBeCloseTo(5, 9);
  });
  it('fuente de corriente + 3 resistencias en 2 nudos', () => {
    const c: Circuit = { components: [I('I1', '0', 'a', 2e-3), R('R1', 'a', '0', 1000), R('R2', 'a', 'b', 2000), R('R3', 'b', '0', 3000)] };
    const { nd, x, ref } = solveNodal(c); nd.free.forEach((r, i) => expect(x[i].re).toBeCloseTo(ref.nodeV[r], 6));
  });
  it('SUPERNUDO: fuente de tensión flotante entre dos nudos', () => {
    const c: Circuit = { components: [V('V0', 'a', '0', 12), R('R1', 'a', 'p', 1000), V('Vf', 'p', 'q', 5), R('R2', 'q', '0', 2000), R('R3', 'p', '0', 3000)] };
    const { nd, x, ref } = solveNodal(c); expect(nd.groupsText.length).toBeGreaterThan(0);
    nd.free.forEach((r, i) => { /* la incógnita es el representante del supernudo */ expect(x[i].re).toBeCloseTo(ref.nodeV[r], 6); });
  });
});
describe('Explicación paso a paso de los ejemplos', () => {
  it('divisor: reduce en serie y da la corriente total 4 mA', () => { const t = text('divisor'); expect(t).toMatch(/en serie/); expect(t).toMatch(/Corriente total/); expect(t).toMatch(/4\s*\\,\s*\\text\{mA\}/); });
  it('dos fuentes: recomienda nudos o mallas, plantea KCL y comprueba el balance de potencias', () => { const t = text('dos-fuentes'); expect(t).toMatch(/KCL/); expect(t).toMatch(/Balance de potencias/); expect(t).toMatch(/Superposición/); expect(t).toMatch(/V_\{n\d+\}\s*=\s*5\\,\\text\{V\}/); });
  it('RC: valor inicial/final y τ = 1 ms, 5τ = 5 ms', () => { const t = text('rc'); expect(t).toMatch(/constante de tiempo/i); expect(t).toMatch(/1\\,\\text\{ms\}/); expect(t).toMatch(/5\\,\\text\{ms\}/); });
  it('RLC en CA: impedancias, Zeq = 100 Ω y circuito resistivo en resonancia', () => { const t = text('rlc-ac'); expect(t).toMatch(/impedancia/i); expect(t).toMatch(/100\\,\\text\{\\Omega\}/); expect(t).toMatch(/puramente resistivo/); });
  it('BJT: comprueba la zona activa con IB>0 y VCE>VCEsat; saturación en el otro', () => { expect(text('bjt-amp')).toMatch(/activa/); expect(text('bjt-sw')).toMatch(/saturación/); });
  it('todos los pasos tienen título y los resaltados son ids reales', () => {
    for (const e of EXAMPLES) { const ids = new Set(e.doc.parts.map((p) => p.id)); for (const s of explain(e.doc)) { expect(s.title.length).toBeGreaterThan(0); for (const h of s.highlight) expect(ids.has(h), `${e.id}:${h}`).toBe(true); } }
  });
});
