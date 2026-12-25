import { Circuit, Component, solveDC } from '../engine';
import { Netlist } from './netlist';

export interface Line { i0: number; slope: number } // i = i0 + slope·v  (v = tensión de prueba)
/** Característica del circuito externo visto desde un dispositivo: se retira el dispositivo, se aplica una tensión de prueba entre sus terminales y se mide la corriente (dos puntos bastan: el resto es lineal). */
function externalLine(c: Circuit, drop: string, a: string, b: string, extra: Component[] = []): Line {
  const base = c.components.filter((e) => e.id !== drop);
  const at = (V: number) => solveDC({ components: [...base, ...extra, { id: '__T', type: 'V', n: [a, b], p: { kind: 'dc', V } }] }).comps.__T.i;
  const i0 = at(0), i1 = at(10); return { i0, slope: (i1 - i0) / 10 };
}
const q = (nl: Netlist, id: string) => nl.circuit.components.find((e) => e.id === id)!;

/** Recta de carga de un diodo/Zener/LED: corriente que entra por el ánodo en función de V_AK. */
export function diodeLoadLine(nl: Netlist, id: string): Line { const d = q(nl, id); return externalLine(nl.circuit, id, d.n[0], d.n[1]); }

/** Recta de carga de un BJT con la corriente de base fijada en su valor de operación: I_C en función de V_CE (sentido real, NPN y PNP). */
export function bjtLoadLine(nl: Netlist, id: string, IB: number): Line {
  const t = q(nl, id); const [C, B, E] = t.n; const pnp = t.p.pol === 'pnp';
  const base: Component = pnp ? { id: '__IB', type: 'I', n: [E, B], p: { kind: 'dc', I: IB } } : { id: '__IB', type: 'I', n: [B, E], p: { kind: 'dc', I: IB } };
  // NPN: IC = corriente de C a E a través de la fuente de prueba; PNP: se invierte el orden para medir IC de E a C
  const L = externalLine(nl.circuit, id, pnp ? E : C, pnp ? C : E, [base]);
  return L;
}
export interface BjtModel { beta: number; Vcesat: number; Vbe: number }
/** Curva I_C(V_CE) del modelo lineal de los apuntes para una corriente de base dada. */
export function bjtCurve(m: BjtModel, IB: number, vmax: number): [number, number][] { const ic = m.beta * IB; return [[0, 0], [m.Vcesat, ic], [vmax, ic]]; }
