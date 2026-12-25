import { describe, it, expect } from 'vitest';
import { Doc, Part, Wire } from '../src/lab/model';
import { DEF } from '../src/lab/library';
import { runSim, SimOk, overlayFor, suggestTime } from '../src/lab/sim';
import { measure, phaseDiff } from '../src/lab/measure';

const P = (id: string, kind: string, x: number, y: number, rot = 0, props: Record<string, number | string> = {}): Part => ({ id, kind, x, y, rot, props: { ...DEF.get(kind)!.defaults, ref: id, ...props } });
const W = (id: string, ax: number, ay: number, bx: number, by: number): Wire => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by } });
const loop = (src: Part, top: Part, side: Part): Doc => ({ parts: [src, top, side, P('G', 'gnd', 5, 8)],
  wires: [W('1', 0, 2, 0, 0), W('2', 0, 0, 3, 0), W('3', 7, 0, 10, 0), W('4', 10, 0, 10, 2), W('5', 0, 6, 0, 8), W('6', 0, 8, 5, 8), W('7', 5, 8, 10, 8), W('8', 10, 8, 10, 6)] });
const ok = (s: ReturnType<typeof runSim>): SimOk => { if (!s.ok) throw new Error(s.error); return s; };

describe('Medidas del osciloscopio', () => {
  const N = 4000, t = Array.from({ length: N }, (_, i) => (i / N) * 0.05), f = 200;
  const sine = (ph = 0, A = 3, off = 1) => t.map((x) => off + A * Math.sin(2 * Math.PI * f * x + (ph * Math.PI) / 180));
  it('Vpp, Vmáx, media, RMS y frecuencia de una senoidal con offset', () => {
    const m = measure(t, sine()); expect(m.vpp).toBeCloseTo(6, 1); expect(m.vmax).toBeCloseTo(4, 1); expect(m.mean).toBeCloseTo(1, 2);
    expect(m.rms).toBeCloseTo(Math.sqrt(1 + 9 / 2), 2); expect(m.freq).toBeCloseTo(200, 0);
  });
  it('RMS de una senoidal pura = A/√2', () => expect(measure(t, sine(0, 5, 0)).rms).toBeCloseTo(5 / Math.SQRT2, 2));
  it('desfase: B adelanta 90° a A', () => expect(phaseDiff(t, sine(0), sine(90))!).toBeCloseTo(90, 0));
  it('desfase: B retrasa 45° a A', () => expect(phaseDiff(t, sine(0), sine(-45))!).toBeCloseTo(-45, 0));
  it('una exponencial (no periódica) no da frecuencia', () => expect(measure(t, t.map((x) => 1 - Math.exp(-x / 0.01))).freq).toBeUndefined());
});
describe('Simulación de un circuito dibujado', () => {
  it('CC: divisor con etiquetas V_R1, I_R1, P_R1 y color por tensión', () => {
    const doc = loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('R2', 'r', 10, 4, 1, { R: 2000 }));
    const s = ok(runSim(doc, 'dc')); const ov = overlayFor(s, doc, 0);
    expect(ov.partLabels!.R2.join('|')).toMatch(/V_R2: 8 V.*I_R2: 4 mA.*P_R2: 32 mW/); expect(ov.partLabels!.V1.join('|')).toMatch(/suministra/);
  });
  it('sobrecarga de potencia en una resistencia de 0,25 W (12 V sobre 100 Ω = 1,44 W)', () => {
    const doc = loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 1 }), P('R2', 'r', 10, 4, 1, { R: 100 }));
    expect(overlayFor(ok(runSim(doc, 'dc')), doc, 0).badge!.R2.text).toBe('SOBRECARGA');
  });
  it('transitorio RC dibujado: duración automática ≈ 5τ y v(τ) = 63,2 %', () => {
    const doc = loop(P('V1', 'vdc', 0, 4, 1, { V: 5 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('C1', 'c', 10, 4, 1, { C: 1e-6 }));
    expect(suggestTime(ok(runSim(doc, 'dc')).nl)).toBeCloseTo(0.005, 4);
    const s = ok(runSim(doc, 'tran')); const t = s.tran!.t, v = s.tran!.comps.C1.v; const k = t.findIndex((x) => x >= 1e-3);
    expect(v[k]).toBeCloseTo(5 * (1 - Math.exp(-1)), 1); expect(v[v.length - 1]).toBeCloseTo(5, 1);
  });
  it('CA fasorial dibujada: RC en ωRC = 1 → |Vc| = 0,707 ∠−45°', () => {
    const f = 1 / (2 * Math.PI * 1e-3), doc = loop(P('V1', 'vac', 0, 4, 1, { amp: 1, freq: f }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('C1', 'c', 10, 4, 1, { C: 1e-6 }));
    const s = ok(runSim(doc, 'ac')); expect(s.ac!.comps.C1.mag.v).toBeCloseTo(Math.SQRT1_2, 4); expect(s.ac!.comps.C1.phaseDeg.v).toBeCloseTo(-45, 2);
  });
  it('osciloscopio: en el RC con senoidal, la corriente adelanta 45° a la tensión de entrada', () => {
    const f = 159.155, doc = loop(P('V1', 'vac', 0, 4, 1, { amp: 1, freq: f }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('C1', 'c', 10, 4, 1, { C: 1e-6 }));
    const s = ok(runSim(doc, 'tran')); const tr = s.tran!; expect(phaseDiff(tr.t, tr.comps.V1.v, tr.comps.R1.i)!).toBeCloseTo(45, 0);
  });
  it('óhmetro: 1 kΩ ∥ 2 kΩ = 667 Ω aunque el circuito no esté conectado a tierra', () => {
    const doc: Doc = { parts: [P('R1', 'r', 5, 0, 0, { R: 1000 }), P('R2', 'r', 5, 4, 0, { R: 2000 }), P('OM', 'om', 12, 2, 1), P('G', 'gnd', 0, 12)],
      wires: [W('a', 3, 0, 3, 4), W('b', 7, 0, 7, 4), W('e', 7, 0, 12, 0), W('f1', 12, 4, 12, 6), W('f2', 12, 6, 3, 6), W('f3', 3, 6, 3, 4)] };
    const s = ok(runSim(doc, 'dc')); expect(Object.values(s.ohm)[0]).toBeCloseTo(2000 / 3, 3);
  });
  it('errores explicados: sin tierra, circuito vacío, varias frecuencias en CA', () => {
    expect(runSim({ parts: [], wires: [] }, 'dc')).toMatchObject({ ok: false });
    const bad = runSim(loop(P('V1', 'vdc', 0, 4, 1), P('R1', 'r', 5, 0), P('R2', 'r', 10, 4, 1)), 'ac'); expect(bad.ok === false && /AC|sinusoidal/.test(bad.error)).toBe(true);
  });
});

import { EXAMPLES } from '../src/lab/examples';
import { buildNetlist } from '../src/lab/netlist';
describe('Catálogo de ejemplos: cada uno es eléctricamente correcto y da el resultado de los apuntes', () => {
  const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!;
  it.each(EXAMPLES.map((e) => [e.id]))('%s: sin avisos y simulable', (id) => {
    const e = ex(id); expect(buildNetlist(e.doc).warnings).toEqual([]); expect(runSim(e.doc, e.mode).ok).toBe(true);
  });
  it('diodo: 4,3 mA', () => expect(ok(runSim(ex('diodo').doc, 'dc')).dc!.comps.D1.i).toBeCloseTo(4.3e-3, 6));
  it('LED: (5−2)/220 = 13,6 mA y ENCENDIDO', () => { const s = ok(runSim(ex('led').doc, 'dc')); expect(s.dc!.comps.LED1.i).toBeCloseTo(3 / 220, 6); expect(overlayFor(s, ex('led').doc, 0).badge!.LED1.text).toBe('ENCENDIDO'); });
  it('Zener: la carga queda a 5,1 V (ruptura)', () => { const s = ok(runSim(ex('zener').doc, 'dc')); expect(s.dc!.comps.RL.v).toBeCloseTo(5.1, 6); expect(s.dc!.comps.Z1.state).toBe('zener'); });
  it('BJT interruptor: SATURACIÓN, VCE = 0,2 V; BJT activa: IC ≈ 1 mA, VCE ≈ 4 V', () => {
    const a = ok(runSim(ex('bjt-sw').doc, 'dc')).dc!.comps.Q1; expect(a.state).toBe('sat'); expect(a.v).toBeCloseTo(0.2, 6);
    const b = ok(runSim(ex('bjt-amp').doc, 'dc')).dc!.comps.Q1; expect(b.state).toBe('active'); expect(b.i).toBeCloseTo(100 * (4.3 / 430000), 8); expect(b.v).toBeCloseTo(5 - 1000 * b.i, 6);
  });
  it('RL: τ = 1 ms, corriente final 100 mA', () => { const s = ok(runSim(ex('rl').doc, 'tran')); const i = s.tran!.comps.R1.i; expect(i[i.length - 1]).toBeCloseTo(0.1 * (1 - Math.exp(-5)), 3); expect(s.tStop).toBeCloseTo(0.005, 4); });
  it('RLC serie en resonancia: corriente = V/R y en fase (φ ≈ 0)', () => {
    const s = ok(runSim(ex('rlc-ac').doc, 'ac')); expect(s.ac!.comps.R1.mag.i).toBeCloseTo(0.01, 4);
    expect(Math.abs(s.ac!.comps.R1.phaseDeg.i - s.ac!.comps.VS.phaseDeg.v + 180) % 360 === 0 || Math.abs(((s.ac!.comps.R1.phaseDeg.i - 0 + 540) % 360) - 180) < 0.5).toBe(true);
  });
});

import { diodeLoadLine, bjtLoadLine } from '../src/lab/loadlines';
describe('Fase 4 · semiconductores en el laboratorio', () => {
  const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!;
  it('PNP activa: IC ≈ 1 mA y VEC = 4 V con la misma magnitud que el NPN', () => {
    const q = ok(runSim(ex('bjt-pnp').doc, 'dc')).dc!.comps.Q1; expect(q.state).toBe('active'); expect(q.i).toBeCloseTo(100 * (4.3 / 430000), 8); expect(q.v).toBeCloseTo(5 - 1000 * q.i, 6);
  });
  it('rectificador de media onda: pico 9,3 V y nunca negativo', () => {
    const s = ok(runSim(ex('rect').doc, 'tran')); const v = s.tran!.comps.RL.v; expect(Math.max(...v)).toBeCloseTo(9.3, 1); expect(Math.min(...v)).toBeGreaterThan(-1e-4);
    expect(s.tran!.comps.D1.state.includes('off') && s.tran!.comps.D1.state.includes('on')).toBe(true);
  });
  it('con filtro: la tensión de salida no baja de ~7 V (rizado ≈ I·T/C ≈ 1,9 V)', () => {
    const s = ok(runSim(ex('rect-c').doc, 'tran')); const v = s.tran!.comps.RL.v; const last = v.slice(Math.floor(v.length / 2)); expect(Math.max(...last)).toBeCloseTo(9.3, 0); expect(Math.min(...last)).toBeGreaterThan(6.5);
  });
  it('recta de carga del diodo: i = (5 − v)/1k y corta a la curva en el punto de operación', () => {
    const s = ok(runSim(ex('diodo').doc, 'dc')); const L = diodeLoadLine(s.nl, 'D1'); expect(L.i0).toBeCloseTo(5e-3, 9); expect(L.slope).toBeCloseTo(-1e-3, 9);
    expect(L.i0 + L.slope * 0.7).toBeCloseTo(s.dc!.comps.D1.i, 9);
  });
  it('recta de carga del BJT (NPN saturado y PNP activo): pasa por el punto de operación (VCE, IC)', () => {
    for (const id of ['bjt-sw', 'bjt-amp', 'bjt-pnp']) { const s = ok(runSim(ex(id).doc, 'dc')); const Q = s.dc!.comps.Q1; const L = bjtLoadLine(s.nl, 'Q1', Q.extra!.IB); expect(L.i0 + L.slope * Q.v).toBeCloseTo(Q.i, 7); expect(L.slope).toBeCloseTo(-1e-3, 6); }
  });
});
