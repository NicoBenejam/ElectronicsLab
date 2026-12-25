import { describe, it, expect } from 'vitest';
import { solveDC, solveTransient, solveAC, Circuit, Component, abs, argDeg } from '../src/engine';

const R = (id: string, a: string, b: string, R: number): Component => ({ id, type: 'R', n: [a, b], p: { R } });
const V = (id: string, a: string, b: string, V: number): Component => ({ id, type: 'V', n: [a, b], p: { kind: 'dc', V } });
const near = (x: number, y: number, rel = 1e-6, abs_ = 1e-9) => expect(Math.abs(x - y)).toBeLessThanOrEqual(Math.max(abs_, rel * Math.abs(y)));

describe('Tema 1 · DC resistivo', () => {
  it('divisor de tensión: 12 V, 1 kΩ + 2 kΩ → I = 4 mA, V(2k) = 8 V', () => {
    const r = solveDC({ components: [V('V1', 'a', '0', 12), R('R1', 'a', 'b', 1e3), R('R2', 'b', '0', 2e3)] });
    near(r.comps.R1.i, 4e-3); near(r.nodeV.b, 8); near(r.comps.R2.p, 32e-3);
    near(r.comps.V1.p, -48e-3); // la fuente suministra 48 mW
  });
  it('divisor de corriente: I2 = I·R1/(R1+R2)', () => {
    const r = solveDC({ components: [{ id: 'I1', type: 'I', n: ['0', 'a'], p: { kind: 'dc', I: 3 } }, R('R1', 'a', '0', 2), R('R2', 'a', '0', 4)] });
    near(r.comps.R2.i, 3 * 2 / 6);
  });
});

describe('Tema 4 · RC (ejemplo I, pàg. 27: Vth=4 V, τ=2 ms)', () => {
  const c: Circuit = { components: [
    // fuente de 2 mA en paralelo con 2 kΩ (la otra 2 kΩ en serie con la fuente de corriente no influye) → Vth = 4 V, Rth = 2 kΩ
    { id: 'I1', type: 'I', n: ['0', 'm'], p: { kind: 'dc', I: 2e-3 } }, R('R0', 'm', 'x', 2e3), R('R1', 'x', '0', 2e3),
    { id: 'C1', type: 'C', n: ['x', '0'], p: { C: 1e-6, v0: 0 } }] };
  it('v(2 ms) = 4(1−e⁻¹) = 2.528 V; i(2 ms) = 0.736 mA', () => {
    const r = solveTransient(c, { tStop: 10e-3, dt: 5e-6 });
    const k = r.t.findIndex((t) => Math.abs(t - 2e-3) < 1e-9);
    near(r.comps.C1.v[k], 2.528, 1e-3); near(r.comps.C1.i[k], 0.736e-3, 2e-3);
    near(r.comps.C1.v[r.t.length - 1], 4 * (1 - Math.exp(-5)), 1e-3);
  });
  it('carga lineal con fuente de corriente en serie (Ex. 4 del examen): v = I·t/C, I = 20 mA → 20 V a 1 ms', () => {
    const r = solveTransient({ components: [{ id: 'I1', type: 'I', n: ['0', 'a'], p: { kind: 'dc', I: 20e-3 } }, { id: 'C1', type: 'C', n: ['a', '0'], p: { C: 1e-6, v0: 0 } }] }, { tStop: 1e-3, dt: 1e-6 });
    near(r.comps.C1.v[r.t.length - 1], 20, 1e-6);
  });
});

describe('Tema 5 · RL con interruptor (Ex. 3 del examen de enero 2026)', () => {
  // 1 V —SW— A ; 6 Ω A→GND ; L(800 mH) A→B ; relé 2 Ω B→GND ; SW cerrado de 0 a 1 s
  const c: Circuit = { components: [V('V1', 's', '0', 1), { id: 'SW', type: 'SW', n: ['s', 'a'], p: { tOn: 0, tOff: 1 } },
    R('R6', 'a', '0', 6), { id: 'L1', type: 'L', n: ['a', 'b'], p: { L: 0.8, i0: 0 } }, R('Rel', 'b', '0', 2)] };
  const r = solveTransient(c, { tStop: 1.6, dt: 0.2e-3 });
  const iAt = (t: number) => r.comps.Rel.i[r.t.findIndex((x) => Math.abs(x - t) < 1e-9)];
  it('iRelay(1 s) = 459 mA', () => near(iAt(1.0), 0.4590, 2e-3));
  it('se descarga con τ = 0,1 s', () => near(iAt(1.1), 0.459 * Math.exp(-1), 5e-3));
  it('relé tanca a 0,277 s i obre a 1,06 s → bombeta encesa 0,784 s', () => {
    const idxOn = r.comps.Rel.i.findIndex((x) => x > 0.25), idxOff = r.comps.Rel.i.findIndex((x, k) => r.t[k] > 1 && x < 0.25);
    near(r.t[idxOn], 0.277, 5e-3); near(r.t[idxOff], 1.06, 5e-3); near(r.t[idxOff] - r.t[idxOn], 0.784, 1e-2);
  });
});

describe('Tema 6 · AC fasorial (Ex. 5 del examen: vS = 4 sin(100t))', () => {
  const base: Component[] = [
    { id: 'Vs', type: 'V', n: ['1', '0'], p: { kind: 'sin', amp: 4, freq: 100 / (2 * Math.PI), phase: 0 } },
    { id: 'C1', type: 'C', n: ['1', '2'], p: { C: 2e-3 } }, { id: 'L', type: 'L', n: ['2', '0'], p: { L: 0.2 } },
    R('R', '2', '3', 10), { id: 'C2', type: 'C', n: ['3', '0'], p: { C: 1e-3 } }];
  it('Zeq = 20,6∠−14°  ⇒  i = 0,194∠14°', () => {
    const r = solveAC({ components: base }, 100); const i = r.comps.C1.i;
    near(abs(i), 4 / Math.hypot(20, 5), 1e-9); near(argDeg(i), 14.036, 1e-4);
    near(abs(r.comps.R.i), 0.2745, 2e-3); // i1
  });
  it('resonancia: inductor en paralelo con la fuente de L = 851,5 mH deja la impedancia real', () => {
    const c = { components: [...base, { id: 'Lp', type: 'L', n: ['1', '0'], p: { L: 0.8515 } } as Component] };
    const r = solveAC(c, 100); const itot = { re: -r.comps.Vs.i.re, im: -r.comps.Vs.i.im };
    expect(Math.abs(argDeg(itot))).toBeLessThan(0.05);
  });
  it('f_res RLC serie = 1/(2π√LC) y |Z| = R en resonancia', () => {
    const L = 10e-3, C = 1e-6, w = 1 / Math.sqrt(L * C);
    const c = { components: [{ id: 'V', type: 'V', n: ['a', '0'], p: { kind: 'sin', amp: 1, freq: 1, phase: 0 } } as Component, R('R', 'a', 'b', 50), { id: 'L', type: 'L', n: ['b', 'c'], p: { L } } as Component, { id: 'C', type: 'C', n: ['c', '0'], p: { C } } as Component] };
    near(abs(solveAC(c, w).comps.R.i), 1 / 50, 1e-6);
  });
});

describe('Tema 7 · Diodos (modelo lineal a trozos)', () => {
  const D = (Vg = 0.7, Rf = 0): Component => ({ id: 'D1', type: 'D', n: ['b', '0'], p: { Vg, Rf, Rr: 1e9 } });
  it('directa: 5 V, 1 kΩ, Vγ = 0,7 V → I = 4,3 mA, estado ON', () => {
    const r = solveDC({ components: [V('V1', 'a', '0', 5), R('R1', 'a', 'b', 1e3), D()] });
    near(r.comps.D1.i, 4.3e-3, 1e-6); expect(r.comps.D1.state).toBe('on');
  });
  it('inversa: −5 V → OFF, I ≈ 0, V_D = −5 V', () => {
    const r = solveDC({ components: [V('V1', 'a', '0', -5), R('R1', 'a', 'b', 1e3), D()] });
    expect(r.comps.D1.state).toBe('off'); expect(Math.abs(r.comps.D1.i)).toBeLessThan(1e-8); near(r.comps.D1.v, -5, 1e-5);
  });
  it('con Rf = 5 Ω: I = (5−0,7)/(1000+5)', () => {
    near(solveDC({ components: [V('V1', 'a', '0', 5), R('R1', 'a', 'b', 1e3), D(0.7, 5)] }).comps.D1.i, 4.3 / 1005, 1e-6);
  });
  it('Zener regulador (Vi = 12 V, Rs = 100 Ω, Vz = 5,1 V, RL = 1 kΩ): Iz = 63,9 mA, VL = 5,1 V', () => {
    const r = solveDC({ components: [V('Vi', 'a', '0', 12), R('Rs', 'a', 'o', 100), R('RL', 'o', '0', 1e3),
      { id: 'Z1', type: 'Z', n: ['0', 'o'], p: { Vg: 0.7, Rf: 0, Rr: 1e9, Vz: 5.1, rz: 0 } }] });
    expect(r.comps.Z1.state).toBe('zener'); near(r.nodeV.o, 5.1, 1e-6); near(-r.comps.Z1.i, 63.9e-3, 1e-6);
  });
});

describe('Tema 8 · BJT (modelo lineal: β=100, VBE=0,7 V, VCEsat=0,2 V) — ejemplo pàg. 46', () => {
  const Q = (pol = 'npn'): Component => ({ id: 'Q1', type: 'Q', n: ['c', 'b', 'e'], p: { pol, beta: 100, Vbe: 0.7, Vbesat: 0.7, Vcesat: 0.2 } });
  const bias = (vbb: number): Circuit => ({ components: [V('Vcc', 'vcc', '0', 5), R('Rc', 'vcc', 'c', 1e3), V('Vbb', 'vb', '0', vbb), R('Rb', 'vb', 'b', 100e3), Q(), { id: 'G', type: 'R', n: ['e', '0'], p: { R: 1e-6 } }] });
  it('saturación: 7,7 V → IB = 70 µA, VCE = 0,2 V, IC = 4,8 mA (< β·IB = 7 mA)', () => {
    const r = solveDC(bias(7.7)); expect(r.comps.Q1.state).toBe('sat');
    near(r.comps.Q1.extra!.IB, 70e-6, 1e-4); near(r.comps.Q1.v, 0.2, 1e-4); near(r.comps.Q1.i, 4.8e-3, 1e-3);
  });
  it('activa: 1,7 V → IB = 10 µA, IC = 1 mA, VCE = 4 V', () => {
    const r = solveDC(bias(1.7)); expect(r.comps.Q1.state).toBe('active');
    near(r.comps.Q1.i, 1e-3, 1e-4); near(r.comps.Q1.v, 4, 1e-4);
  });
  it('corte: 0 V → IC = 0, VCE = VCC', () => {
    const r = solveDC(bias(0)); expect(r.comps.Q1.state).toBe('cut'); near(r.comps.Q1.v, 5, 1e-6);
  });
  it('PNP (alimentación negativa) activa con las mismas magnitudes', () => {
    const c: Circuit = { components: [V('Vcc', 'vcc', '0', -5), R('Rc', 'vcc', 'c', 1e3), V('Vbb', 'vb', '0', -1.7), R('Rb', 'vb', 'b', 100e3), { ...Q('pnp') }, { id: 'G', type: 'R', n: ['e', '0'], p: { R: 1e-6 } }] };
    const r = solveDC(c); expect(r.comps.Q1.state).toBe('active'); near(r.comps.Q1.i, 1e-3, 1e-3); near(r.comps.Q1.v, 4, 1e-3);
  });
});

describe('Validación y errores explicados', () => {
  it('dos fuentes de tensión distintas en paralelo → error explicativo', () => {
    expect(() => solveDC({ components: [V('V1', 'a', '0', 5), V('V2', 'a', '0', 3)] })).toThrow(/no se puede resolver/);
  });
  it('sin tierra → error', () => {
    expect(() => solveDC({ components: [V('V1', 'a', 'b', 5), R('R1', 'a', 'b', 1)] })).toThrow(/tierra/);
  });
  it('AC con diodo → rechazado explícitamente (no se inventan resultados)', () => {
    expect(() => solveAC({ components: [V('V1', 'a', '0', 5), { id: 'D', type: 'D', n: ['a', '0'], p: {} }] }, 100)).toThrow(/lineales/);
  });
});
