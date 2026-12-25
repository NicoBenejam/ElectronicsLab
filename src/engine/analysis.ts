import { Cx, cx, abs, argDeg, mul, SingularCircuitError } from './complex';
import { Circuit, CompResult, DCResult, DeviceState } from './types';
import { Ctx, Hist, assemble, componentValues, initialStates, solveSystem, worstViolation, Solved } from './mna';

const MAX_ITER = 200;

function toResults(c: Circuit, ctx: Ctx, s: Solved): Record<string, CompResult> {
  const vals = componentValues(c, ctx, s); const out: Record<string, CompResult> = {};
  for (const e of c.components) {
    const { v, i, ib } = vals.get(e.id)!; const st = ctx.states.get(e.id);
    if (e.type === 'Q') {
      const vbe = (e.p.pol === 'pnp' ? -1 : 1) * (s.vn(e.n[1]).re - s.vn(e.n[2]).re);
      const ie = (ib?.re ?? 0) + i.re;
      out[e.id] = { id: e.id, v: v.re, i: i.re, p: v.re * i.re + vbe * (ib?.re ?? 0), state: st, extra: { IB: ib?.re ?? 0, IC: i.re, IE: ie, VBE: vbe, VCE: v.re } };
    } else out[e.id] = { id: e.id, v: v.re, i: i.re, p: v.re * i.re, state: st };
  }
  return out;
}
const nodeMap = (s: Solved) => { const o: Record<string, number> = { '0': 0 }; for (const n of s.sys.nodes) o[n] = s.vn(n).re; return o; };

/** Resuelve el estado de los dispositivos no lineales cambiando de uno en uno el más incoherente. */
function solveNonlinear(c: Circuit, ctx: Ctx): { s: Solved; iterations: number } {
  for (let it = 1; it <= MAX_ITER; it++) {
    const s = solveSystem(c, ctx);
    if (!ctx.states.size) return { s, iterations: it };
    const bad = worstViolation(c, ctx, s, componentValues(c, ctx, s));
    if (!bad) return { s, iterations: it };
    ctx.states.set(bad.id, bad.to);
  }
  throw new SingularCircuitError('No se ha encontrado un estado coherente para los diodos/transistores (posible oscilación o circuito mal planteado).');
}

/** Punto de operación DC: condensadores = circuito abierto, inductores = cortocircuito (régimen permanente). */
export function solveDC(c: Circuit): DCResult {
  const ctx: Ctx = { mode: 'dc', states: initialStates(c) };
  const { s, iterations } = solveNonlinear(c, ctx);
  return { nodeV: nodeMap(s), comps: toResults(c, ctx, s), iterations };
}

export interface TranOptions { tStop: number; dt?: number; maxPoints?: number }
export interface TranResult { t: number[]; comps: Record<string, { v: number[]; i: number[]; p: number[]; state: (string | undefined)[] }>; nodeV: Record<string, number[]> }

/** Transitorio con integración trapezoidal (primer paso y cambios de interruptor con Euler implícito). Condiciones iniciales: v0 (C), i0 (L). */
export function solveTransient(c: Circuit, o: TranOptions): TranResult {
  const dt = o.dt ?? o.tStop / 2000, N = Math.round(o.tStop / dt);
  const hist: Hist = { vC: new Map(), iC: new Map(), iL: new Map(), vL: new Map() };
  for (const e of c.components) {
    if (e.type === 'C') { hist.vC.set(e.id, Number(e.p.v0 ?? 0)); hist.iC.set(e.id, 0); }
    if (e.type === 'L') { hist.iL.set(e.id, Number(e.p.i0 ?? 0)); hist.vL.set(e.id, 0); }
  }
  const states = initialStates(c);
  const res: TranResult = { t: [], comps: {}, nodeV: {} };
  for (const e of c.components) res.comps[e.id] = { v: [], i: [], p: [], state: [] };
  const swAt = (t: number) => c.components.filter((e) => e.type === 'SW').map((e) => t >= Number(e.p.tOn ?? 0) && t < Number(e.p.tOff ?? Infinity));
  const stride = Math.max(1, Math.ceil(N / (o.maxPoints ?? 20000)));
  let prevSw = swAt(dt / 2);
  for (let k = 1; k <= N; k++) {
    const t = k * dt, tSw = t - dt / 2;            // el interruptor se evalúa a mitad de paso
    const now = swAt(tSw), changed = now.some((v, j) => v !== prevSw[j]);
    prevSw = now;
    const ctx: Ctx = { mode: 'tran', t, tSw, dt, trap: k > 1 && !changed, hist, states };
    const { s } = solveNonlinear(c, ctx);
    const vals = componentValues(c, ctx, s);
    if ((k - 1) % stride === 0) {
      res.t.push(t);
      const r = toResults(c, ctx, s);
      for (const e of c.components) { const q = res.comps[e.id], x = r[e.id]; q.v.push(x.v); q.i.push(x.i); q.p.push(x.p); q.state.push(x.state); }
      for (const n of s.sys.nodes) (res.nodeV[n] ??= []).push(s.vn(n).re);
    }
    for (const e of c.components) { // actualizar historia
      const v = vals.get(e.id)!;
      if (e.type === 'C') { hist.vC.set(e.id, v.v.re); hist.iC.set(e.id, v.i.re); }
      if (e.type === 'L') { hist.iL.set(e.id, v.i.re); hist.vL.set(e.id, v.v.re); }
    }
  }
  return res;
}

export interface ACComp { id: string; v: Cx; i: Cx; mag: { v: number; i: number }; phaseDeg: { v: number; i: number }; S: Cx }
export interface ACResult { omega: number; nodeV: Record<string, Cx>; comps: Record<string, ACComp> }

/** Análisis fasorial (amplitudes de pico, referencia seno: vS = A·sin(ωt) ⇒ A∠0°), como en el Tema 6. Sólo elementos lineales. */
export function solveAC(c: Circuit, omega: number): ACResult {
  if (c.components.some((e) => ['D', 'Z', 'Q'].includes(e.type)))
    throw new SingularCircuitError('El análisis fasorial sólo admite elementos lineales (R, L, C, fuentes). Los diodos y transistores requieren linealizar (modelo de pequeña señal).');
  const ctx: Ctx = { mode: 'ac', omega, states: new Map() };
  const s = solveSystem(c, ctx); const vals = componentValues(c, ctx, s);
  const comps: Record<string, ACComp> = {}, nodeV: Record<string, Cx> = { '0': cx(0) };
  for (const n of s.sys.nodes) nodeV[n] = s.vn(n);
  for (const e of c.components) {
    const { v, i } = vals.get(e.id)!;
    comps[e.id] = { id: e.id, v, i, mag: { v: abs(v), i: abs(i) }, phaseDeg: { v: argDeg(v), i: argDeg(i) }, S: mul(cx(0.5), mul(v, { re: i.re, im: -i.im })) };
  }
  return { omega, nodeV, comps };
}
void assemble;
