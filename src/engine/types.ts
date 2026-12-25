/**
 * Convenciones (las de los apuntes):
 *  - Cada componente de 2 terminales tiene nodos n=[a,b]. Corriente i y tensión v = V(a)-V(b)
 *    con criterio pasivo: p = v·i > 0 => el elemento ABSORBE potencia; p < 0 => la SUMINISTRA.
 *  - Fuente de corriente: la flecha va de a hacia b (la corriente atraviesa la fuente de a a b).
 *  - Fuente de tensión: a es el terminal +.
 *  - Diodo / Zener: a = ánodo, b = cátodo.
 *  - BJT: n = [colector, base, emisor]; las corrientes IB, IC, IE se dan en su SENTIDO REAL (válido NPN y PNP).
 *  - Nodo de tierra: "0".
 */
export type CType = 'R' | 'V' | 'I' | 'C' | 'L' | 'D' | 'Z' | 'Q' | 'SW';
export interface Component { id: string; type: CType; n: string[]; p: Record<string, number | string> }
export interface Circuit { components: Component[] }

/** Parámetros por tipo
 *  R: R | V: kind('dc'|'sin'|'square'), V (dc) | amp, freq, phase(deg), offset, duty | I: igual que V (I en lugar de V)
 *  C: C, v0 | L: L, i0 | SW: tOn, tOff
 *  D: Vg (V umbral), Rf, Rr  (modelo lineal a trozos del Tema 7)
 *  Z: Vg, Rf, Rr, Vz, rz
 *  Q: pol('npn'|'pnp'), beta, Vbe, Vbesat, Vcesat, Ico  (modelo lineal del Tema 8)
 */
export type DeviceState = 'on' | 'off' | 'zener' | 'cut' | 'active' | 'sat';

export interface CompResult {
  id: string;
  v: number;           // V(a)-V(b)  (para Q: VCE con signo real)
  i: number;           // corriente de a a b (para Q: IC)
  p: number;           // potencia absorbida (>0 absorbe, <0 suministra)
  state?: DeviceState;
  extra?: Record<string, number>;
}
export interface DCResult { nodeV: Record<string, number>; comps: Record<string, CompResult>; iterations: number }
