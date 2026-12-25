import { describe, it, expect } from 'vitest';
import { Doc, Part, Wire, connectivity, absTerminals } from '../src/lab/model';
import { terminalsOf, DEF } from '../src/lab/library';
import { buildNetlist } from '../src/lab/netlist';
import { solveDC } from '../src/engine';
import { parseEng, fmt } from '../src/lab/eng';

const P = (id: string, kind: string, x: number, y: number, rot = 0, props: Record<string, number | string> = {}): Part => ({ id, kind, x, y, rot, props: { ...DEF.get(kind)!.defaults, ref: id, ...props } });
const W = (id: string, ax: number, ay: number, bx: number, by: number): Wire => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by } });

// V1(12 V) a la izquierda (vertical), R1 1k arriba, R2 2k vertical a la derecha, GND abajo
const divider: Doc = {
  parts: [P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('R2', 'r', 10, 4, 1, { R: 2000 }), P('G', 'gnd', 5, 8)],
  wires: [W('w1', 0, 2, 0, 0), W('w2', 0, 0, 3, 0), W('w3', 7, 0, 10, 0), W('w4', 10, 0, 10, 2), W('w5', 0, 6, 0, 8), W('w6', 0, 8, 5, 8), W('w7', 5, 8, 10, 8), W('w8', 10, 8, 10, 6)],
};
describe('Conectividad real del lienzo', () => {
  it('terminales giran con la pieza', () => {
    const t = absTerminals(P('R', 'r', 5, 5, 1), terminalsOf); expect(t).toEqual([{ x: 5, y: 3 }, { x: 5, y: 7 }]); // rot 1: el terminal a queda arriba
  });
  it('un cruce de cables sin extremo NO conecta; un T sí', () => {
    const cross: Doc = { parts: [], wires: [W('a', 0, 2, 4, 2), W('b', 2, 0, 2, 4)] };
    const c = connectivity(cross, terminalsOf); expect(c.wireNet.get('a')).not.toBe(c.wireNet.get('b'));
    const tee: Doc = { parts: [], wires: [W('a', 0, 2, 4, 2), W('b', 2, 2, 2, 4)] };
    const t = connectivity(tee, terminalsOf); expect(t.wireNet.get('a')).toBe(t.wireNet.get('b')); expect(t.junctions).toHaveLength(1);
  });
  it('un terminal apoyado sobre un cable lo conecta', () => {
    const d: Doc = { parts: [P('R', 'r', 2, 3, 1)], wires: [W('w', 0, 0, 6, 0), W('x', 2, 1, 2, 0)] };
    const c = connectivity(d, terminalsOf); const [t0] = absTerminals(d.parts[0], terminalsOf); expect(c.netOf(t0)).toBe(c.wireNet.get('w'));
  });
});
describe('Netlist → motor', () => {
  it('el divisor dibujado se simula con resultados reales: V(R2)=8 V, I=4 mA', () => {
    const nl = buildNetlist(divider); expect(nl.warnings).toEqual([]);
    const r = solveDC(nl.circuit); expect(r.comps.R1.i).toBeCloseTo(4e-3, 9); expect(r.comps.R2.v).toBeCloseTo(8, 6);
    expect(r.comps.V1.p).toBeCloseTo(-48e-3, 9);
  });
  it('la polaridad invertida de la fuente cambia el signo de la corriente', () => {
    const d = { ...divider, parts: divider.parts.map((p) => (p.id === 'V1' ? { ...p, props: { ...p.props, pol: '-1' } } : p)) };
    expect(solveDC(buildNetlist(d).circuit).comps.R1.i).toBeCloseTo(-4e-3, 9);
  });
  it('avisa de terminales sin conectar y de falta de tierra', () => {
    const w = buildNetlist({ parts: [P('R1', 'r', 0, 0)], wires: [] }).warnings.map((x) => x.text).join('|');
    expect(w).toMatch(/GND/); expect(w).toMatch(/sin conectar/);
  });
  it('un diodo real dibujado conduce con la polaridad correcta (4,3 mA) y no con la inversa', () => {
    const mk = (flip: boolean): Doc => ({ parts: [P('V', 'vdc', 0, 4, 1, { V: 5 }), P('R', 'r', 5, 0, 0, { R: 1000 }), P('D', 'dreal', 10, 4, flip ? 3 : 1), P('G', 'gnd', 5, 8)],
      wires: [W('1', 0, 2, 0, 0), W('2', 0, 0, 3, 0), W('3', 7, 0, 10, 0), W('4', 10, 0, 10, 2), W('5', 0, 6, 0, 8), W('6', 0, 8, 5, 8), W('7', 5, 8, 10, 8), W('8', 10, 8, 10, 6)] });
    expect(solveDC(buildNetlist(mk(false)).circuit).comps.D.i).toBeCloseTo(4.3e-3, 6);
    expect(Math.abs(solveDC(buildNetlist(mk(true)).circuit).comps.D.i)).toBeLessThan(1e-6);
  });
});
describe('Valores en notación de ingeniería', () => {
  it('parseEng', () => { expect(parseEng('4k7')).toBeCloseTo(4700); expect(parseEng('10u')).toBeCloseTo(1e-5); expect(parseEng('2,2 kΩ')).toBeCloseTo(2200); expect(parseEng('1e-3')).toBe(1e-3); expect(parseEng('abc')).toBeNaN(); expect(parseEng('100n')).toBeCloseTo(1e-7); expect(parseEng('5 V')).toBe(5); });
  it('fmt', () => { expect(fmt(0.0125, 'A')).toBe('12.5 mA'); expect(fmt(1000, 'Ω')).toBe('1 kΩ'); expect(fmt(4.7e-6, 'F')).toBe('4.7 µF'); });
});
describe('parseEng con unidades', () => {
  it('prefijos + unidades', () => { for (const [t, v] of [['4.3 mA', 4.3e-3], ['4,3mA', 4.3e-3], ['0,5 ms', 5e-4], ['10 µF', 1e-5], ['2.2kΩ', 2200], ['1 MΩ', 1e6], ['50 Hz', 50], ['3 kHz', 3000], ['12 V', 12], ['25 mW', 0.025], ['5 s', 5], ['-2 mA', -2e-3], ['1e3', 1000], ['4k7', 4700], ['−3', -3], ['75°', 75]] as [string, number][]) expect(parseEng(t), t).toBeCloseTo(v, 12); });
  it('inválidos', () => { for (const t of ['', 'abc', '5 x', 'mA', '1..2']) expect(parseEng(t), t).toBeNaN(); });
});
