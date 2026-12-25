import { Doc, Part, Wire } from './model';
import { DEF } from './library';

type Pr = Record<string, number | string>;
export const P = (id: string, kind: string, x: number, y: number, rot = 0, props: Pr = {}): Part => ({ id, kind, x, y, rot, props: { ...DEF.get(kind)!.defaults, ref: id, ...props } });
export const W = (id: string, ax: number, ay: number, bx: number, by: number): Wire => ({ id, a: { x: ax, y: ay }, b: { x: bx, y: by } });
const poly = (pre: string, pts: [number, number][]): Wire[] => pts.slice(1).map((p, i) => W(`${pre}${i}`, pts[i][0], pts[i][1], p[0], p[1]));

/** Lazo simple: fuente a la izquierda, un elemento arriba y otro a la derecha (vertical), tierra abajo. */
export function loop(src: Part, top: Part, side: Part): Doc {
  return { parts: [src, top, side, P('GND', 'gnd', 5, 8)], wires: [...poly('a', [[0, 2], [0, 0], [3, 0]]), ...poly('b', [[7, 0], [10, 0], [10, 2]]), ...poly('c', [[0, 6], [0, 8], [10, 8], [10, 6]])] };
}
export interface Example { id: string; name: string; mode: 'dc' | 'tran' | 'ac'; doc: Doc; note: string }
export const EXAMPLES: Example[] = [
  { id: 'divisor', name: 'Divisor de tensión (12 V, 1 kΩ + 2 kΩ)', mode: 'dc', note: 'V_R2 = 12·2k/(1k+2k) = 8 V; I = 4 mA.', doc: loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('R2', 'r', 10, 4, 1, { R: 2000 })) },
  { id: 'rc', name: 'Circuito RC: carga del condensador', mode: 'tran', note: 'τ = R·C = 1 ms; en 5τ el condensador está cargado.', doc: loop(P('V1', 'vdc', 0, 4, 1, { V: 5 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('C1', 'c', 10, 4, 1, { C: 1e-6 })) },
  { id: 'rl', name: 'Circuito RL: carga del inductor', mode: 'tran', note: 'τ = L/R = 1 ms; I_final = V/R = 100 mA.', doc: loop(P('V1', 'vdc', 0, 4, 1, { V: 10 }), P('R1', 'r', 5, 0, 0, { R: 100 }), P('L1', 'l', 10, 4, 1, { L: 0.1 })) },
  { id: 'diodo', name: 'Diodo real en directa (5 V, 1 kΩ)', mode: 'dc', note: 'I = (5 − 0,7)/1k = 4,3 mA. Prueba a girar el diodo (R) para invertirlo.', doc: loop(P('V1', 'vdc', 0, 4, 1, { V: 5 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('D1', 'dreal', 10, 4, 1)) },
  { id: 'led', name: 'LED con resistencia limitadora', mode: 'dc', note: 'I = (5 − 2)/220 ≈ 13,6 mA.', doc: loop(P('V1', 'vdc', 0, 4, 1, { V: 5 }), P('R1', 'r', 5, 0, 0, { R: 220 }), P('LED1', 'led', 10, 4, 1)) },
  { id: 'zener', name: 'Regulador con diodo Zener (12 V → 5,1 V)', mode: 'dc', note: 'El Zener en ruptura mantiene 5,1 V en la carga.', doc: { ...loop(P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 100 }), P('Z1', 'zener', 10, 4, 3)), parts: [P('V1', 'vdc', 0, 4, 1, { V: 12 }), P('R1', 'r', 5, 0, 0, { R: 100 }), P('Z1', 'zener', 10, 4, 3), P('RL', 'r', 15, 4, 1, { R: 1000 }), P('GND', 'gnd', 5, 8)],
    wires: [...poly('a', [[0, 2], [0, 0], [3, 0]]), ...poly('b', [[7, 0], [15, 0], [15, 2]]), W('b2', 10, 0, 10, 2), ...poly('c', [[0, 6], [0, 8], [15, 8], [15, 6]]), W('c2', 10, 8, 10, 6)] } },
  { id: 'rlc-ac', name: 'RLC serie en CA, en resonancia', mode: 'ac', note: 'f₀ = 1/(2π√LC) ≈ 1,59 kHz; en resonancia Z = R y la corriente está en fase con la tensión.',
    doc: { parts: [P('VS', 'vac', 0, 4, 1, { amp: 1, freq: 1591.5 }), P('R1', 'r', 4, 0, 0, { R: 100 }), P('L1', 'l', 10, 0, 0, { L: 0.01 }), P('C1', 'c', 14, 4, 1, { C: 1e-6 }), P('GND', 'gnd', 7, 8)],
      wires: [...poly('a', [[0, 2], [0, 0], [2, 0]]), W('b', 6, 0, 8, 0), ...poly('c', [[12, 0], [14, 0], [14, 2]]), ...poly('d', [[0, 6], [0, 8], [14, 8], [14, 6]])] } },
  { id: 'bjt-sw', name: 'BJT NPN como interruptor (saturación)', mode: 'dc', note: 'I_B = (5 − 0,7)/47k ≈ 91 µA ⇒ β·I_B > I_Csat: el transistor satura y V_CE = 0,2 V.',
    doc: { parts: [P('Vcc', 'vdc', 0, 4, 1, { V: 5 }), P('RC', 'r', 11, 1, 1, { R: 1000 }), P('RB', 'r', 5, 3, 1, { R: 47000 }), P('Q1', 'npn', 10, 6), P('GND', 'gnd', 11, 10)],
      wires: [...poly('a', [[0, 2], [0, -1], [11, -1]]), W('b', 5, -1, 5, 1), W('c', 11, 3, 11, 4), ...poly('d', [[5, 5], [5, 6], [8, 6]]), W('e', 11, 8, 11, 10), ...poly('f', [[0, 6], [0, 10], [11, 10]])] } },
  { id: 'bjt-amp', name: 'BJT NPN en zona activa', mode: 'dc', note: 'Con RB = 430k: I_B ≈ 10 µA, I_C = β·I_B ≈ 1 mA, V_CE ≈ 4 V.',
    doc: { parts: [P('Vcc', 'vdc', 0, 4, 1, { V: 5 }), P('RC', 'r', 11, 1, 1, { R: 1000 }), P('RB', 'r', 5, 3, 1, { R: 430000 }), P('Q1', 'npn', 10, 6), P('GND', 'gnd', 11, 10)],
      wires: [...poly('a', [[0, 2], [0, -1], [11, -1]]), W('b', 5, -1, 5, 1), W('c', 11, 3, 11, 4), ...poly('d', [[5, 5], [5, 6], [8, 6]]), W('e', 11, 8, 11, 10), ...poly('f', [[0, 6], [0, 10], [11, 10]])] } },
];

const rectBase = (withCap: boolean): Doc => ({
  parts: [P('VS', 'vac', 0, 4, 1, { amp: 10, freq: 50 }), P('D1', 'dreal', 5, 0, 0, { Vg: 0.7 }), P('RL', 'r', 10, 4, 1, { R: 1000 }), ...(withCap ? [P('C1', 'c', 14, 4, 1, { C: 1e-4 })] : []), P('GND', 'gnd', 5, 8)],
  wires: [...poly('a', [[0, 2], [0, 0], [3, 0]]), ...poly('b', [[7, 0], [withCap ? 14 : 10, 0], [withCap ? 14 : 10, 2]]), ...(withCap ? [W('b2', 10, 0, 10, 2), W('c2', 10, 8, 10, 6)] : []), ...poly('c', [[0, 6], [0, 8], [withCap ? 14 : 10, 8], [withCap ? 14 : 10, 6]])],
});
EXAMPLES.push(
  { id: 'rect', name: 'Rectificador de media onda', mode: 'tran', note: 'Sólo conduce el semiciclo positivo: V_pico de salida = 10 − 0,7 = 9,3 V. Abre el osciloscopio y compara entrada y salida.', doc: rectBase(false) },
  { id: 'rect-c', name: 'Rectificador con filtro de condensador', mode: 'tran', note: 'El condensador se carga en el pico y se descarga por la carga: rizado ≈ I·T/C.', doc: rectBase(true) },
  { id: 'bjt-pnp', name: 'BJT PNP en zona activa', mode: 'dc', note: 'El emisor va al + y la corriente de base sale de la base: I_B ≈ 10 µA, I_C ≈ 1 mA, V_EC ≈ 4 V.',
    doc: { parts: [P('Vcc', 'vdc', 0, 4, 1, { V: 5 }), P('Q1', 'pnp', 10, 4, 2), P('RC', 'r', 9, 8, 1, { R: 1000 }), P('RB', 'r', 12, 7, 1, { R: 430000 }), P('GND', 'gnd', 9, 10)],
      wires: [...poly('a', [[0, 2], [0, -1], [9, -1], [9, 2]]), W('b', 12, 4, 12, 5), ...poly('c', [[12, 9], [12, 10], [9, 10]]), ...poly('d', [[0, 6], [0, 10], [9, 10]])] } },
);

EXAMPLES.push(
  { id: 'dos-fuentes', name: 'Dos fuentes y tres resistencias (superposición, mallas, nudos)', mode: 'dc', note: 'V₁ = 10 V, V₂ = 5 V, R₁ = R₂ = R₃ = 1 kΩ. Por nudos: V_R2 = 5 V. Prueba EXPLICAR CIRCUITO.',
    doc: { parts: [P('V1', 'vdc', 0, 4, 1, { V: 10 }), P('R1', 'r', 4, 0, 0, { R: 1000 }), P('R2', 'r', 8, 4, 1, { R: 1000 }), P('R3', 'r', 12, 0, 0, { R: 1000 }), P('V2', 'vdc', 16, 4, 1, { V: 5 }), P('GND', 'gnd', 8, 8)],
      wires: [...poly('a', [[0, 2], [0, 0], [2, 0]]), W('b', 6, 0, 10, 0), W('b2', 8, 0, 8, 2), ...poly('c', [[14, 0], [16, 0], [16, 2]]), ...poly('d', [[0, 6], [0, 8], [16, 8], [16, 6]]), W('e', 8, 6, 8, 8)] } },
  { id: 'rc-ac', name: 'RC serie con señal sinusoidal (desfase)', mode: 'tran', note: 'f = 159 Hz ⇒ ωRC = 1: la corriente adelanta 45° a la tensión de la fuente. Compara canales en el osciloscopio.', doc: loop(P('V1', 'vac', 0, 4, 1, { amp: 1, freq: 159.155 }), P('R1', 'r', 5, 0, 0, { R: 1000 }), P('C1', 'c', 10, 4, 1, { C: 1e-6 })) },
);
