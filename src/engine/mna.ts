import { Cx, cx, ZERO, add, sub, mul, div, neg, solveLinear, SingularCircuitError } from './complex';
import { Circuit, Component, DeviceState, CompResult } from './types';

export type Mode = 'dc' | 'tran' | 'ac';
export interface Hist { vC: Map<string, number>; iC: Map<string, number>; iL: Map<string, number>; vL: Map<string, number> }
export interface Ctx {
  mode: Mode; omega?: number; dt?: number; t?: number; tSw?: number; trap?: boolean;
  hist?: Hist; states: Map<string, DeviceState>;
}
const num = (e: Component, k: string, d: number) => (typeof e.p[k] === 'number' ? (e.p[k] as number) : d);
const GMIN = 1e-12;

export function initialStates(c: Circuit): Map<string, DeviceState> {
  const m = new Map<string, DeviceState>();
  for (const e of c.components) {
    if (e.type === 'D' || e.type === 'Z') m.set(e.id, 'off');
    if (e.type === 'Q') m.set(e.id, 'cut');
  }
  return m;
}

/** Valor instantáneo (o DC) de una fuente V/I. En AC devuelve el fasor (amplitud de pico ∠ fase, referencia seno). */
export function sourceValue(e: Component, ctx: Ctx): Cx {
  const kind = (e.p.kind as string) ?? 'dc';
  const dcv = num(e, e.type === 'V' ? 'V' : 'I', 0);
  if (ctx.mode === 'ac') {
    if (kind !== 'sin') return ZERO; // las fuentes DC se anulan en el análisis fasorial
    const ph = (num(e, 'phase', 0) * Math.PI) / 180, a = num(e, 'amp', 0);
    return cx(a * Math.cos(ph), a * Math.sin(ph));
  }
  if (kind === 'dc') return cx(dcv);
  const off = num(e, 'offset', 0), amp = num(e, 'amp', 0), f = num(e, 'freq', 0);
  if (ctx.mode === 'dc') return cx(off); // punto de operación: sólo componente continua
  const t = ctx.t ?? 0;
  if (kind === 'sin') return cx(off + amp * Math.sin(2 * Math.PI * f * t + (num(e, 'phase', 0) * Math.PI) / 180));
  const duty = num(e, 'duty', 0.5), fr = (t * f) % 1;
  return cx(off + (fr < duty ? amp : -amp));
}
const swClosed = (e: Component, t: number) => t >= num(e, 'tOn', 0) && t < num(e, 'tOff', Infinity);

export function nBranches(e: Component, ctx: Ctx): number {
  const s = ctx.states.get(e.id);
  switch (e.type) {
    case 'V': case 'L': return 1;
    case 'D': return s === 'on' ? 1 : 0;
    case 'Z': return s === 'on' || s === 'zener' ? 1 : 0;
    case 'Q': return s === 'active' ? 1 : s === 'sat' ? 2 : 0;
    default: return 0;
  }
}

export interface System { A: Cx[][]; b: Cx[]; nodeIdx: Map<string, number>; nodes: string[]; branch: Map<string, number[]>; size: number }

export function assemble(c: Circuit, ctx: Ctx): System {
  const nodes: string[] = [];
  const nodeIdx = new Map<string, number>();
  let grounded = false;
  for (const e of c.components) for (const n of e.n) {
    if (n === '0') grounded = true;
    else if (!nodeIdx.has(n)) { nodeIdx.set(n, nodes.length); nodes.push(n); }
  }
  if (!grounded) throw new SingularCircuitError('Falta conectar algún punto a tierra (GND, nodo "0").');
  let size = nodes.length;
  const branch = new Map<string, number[]>();
  for (const e of c.components) { const k = nBranches(e, ctx); if (k) branch.set(e.id, Array.from({ length: k }, () => size++)); }
  const A: Cx[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => ZERO));
  const b: Cx[] = Array.from({ length: size }, () => ZERO);
  const ix = (n: string) => (n === '0' ? -1 : nodeIdx.get(n)!);
  const aA = (r: number, k: number, v: Cx) => { if (r >= 0 && k >= 0) A[r][k] = add(A[r][k], v); };
  const aB = (r: number, v: Cx) => { if (r >= 0) b[r] = add(b[r], v); };
  const conduct = (a: number, bb: number, g: Cx) => { aA(a, a, g); aA(bb, bb, g); aA(a, bb, neg(g)); aA(bb, a, neg(g)); };
  /** Rama con incógnita de corriente k (de a a b a través del elemento): V(a)-V(b) - Z·i = E */
  const vbranch = (a: number, bb: number, k: number, Z: Cx, E: Cx) => {
    aA(a, k, cx(1)); aA(bb, k, cx(-1)); aA(k, a, cx(1)); aA(k, bb, cx(-1)); aA(k, k, neg(Z)); aB(k, E);
  };
  for (let i = 0; i < nodes.length; i++) A[i][i] = cx(GMIN);

  for (const e of c.components) {
    const [n0, n1, n2] = e.n.map(ix);
    const k = branch.get(e.id) ?? [];
    const st = ctx.states.get(e.id);
    switch (e.type) {
      case 'R': conduct(n0, n1, cx(1 / num(e, 'R', 1))); break;
      case 'SW': conduct(n0, n1, cx(swClosed(e, ctx.tSw ?? ctx.t ?? 0) ? 1e6 : 1e-12)); break;
      case 'V': vbranch(n0, n1, k[0], ZERO, sourceValue(e, ctx)); break;
      case 'I': { const I = sourceValue(e, ctx); aB(n0, neg(I)); aB(n1, I); break; }
      case 'C': {
        const C = num(e, 'C', 1e-6);
        if (ctx.mode === 'dc') break;
        if (ctx.mode === 'ac') { conduct(n0, n1, cx(0, ctx.omega! * C)); break; }
        const dt = ctx.dt!, trap = ctx.trap!;
        const G = (trap ? 2 : 1) * C / dt, vp = ctx.hist!.vC.get(e.id)!, ip = ctx.hist!.iC.get(e.id)!;
        const Ieq = G * vp + (trap ? ip : 0);
        conduct(n0, n1, cx(G)); aB(n0, cx(Ieq)); aB(n1, cx(-Ieq)); break;
      }
      case 'L': {
        const L = num(e, 'L', 1e-3);
        if (ctx.mode === 'dc') vbranch(n0, n1, k[0], ZERO, ZERO);
        else if (ctx.mode === 'ac') vbranch(n0, n1, k[0], cx(0, ctx.omega! * L), ZERO);
        else {
          const dt = ctx.dt!, trap = ctx.trap!, Req = (trap ? 2 : 1) * L / dt;
          const ip = ctx.hist!.iL.get(e.id)!, vp = ctx.hist!.vL.get(e.id)!;
          vbranch(n0, n1, k[0], cx(Req), cx(-Req * ip - (trap ? vp : 0)));
        }
        break;
      }
      case 'D': {
        if (st === 'on') vbranch(n0, n1, k[0], cx(num(e, 'Rf', 0)), cx(num(e, 'Vg', 0.7)));
        else conduct(n0, n1, cx(1 / num(e, 'Rr', 1e9)));
        break;
      }
      case 'Z': {
        if (st === 'on') vbranch(n0, n1, k[0], cx(num(e, 'Rf', 0)), cx(num(e, 'Vg', 0.7)));
        else if (st === 'zener') vbranch(n0, n1, k[0], cx(num(e, 'rz', 0)), cx(-num(e, 'Vz', 5.1)));
        else conduct(n0, n1, cx(1 / num(e, 'Rr', 1e9)));
        break;
      }
      case 'Q': { // n0=C, n1=B, n2=E ; s=+1 NPN, -1 PNP ; k[0]=IB (sentido real) ; k[1]=IC (sólo saturación)
        const s = e.p.pol === 'pnp' ? -1 : 1, beta = num(e, 'beta', 100), Ico = num(e, 'Ico', 0);
        if (st === 'cut') break;
        const Vbe = st === 'sat' ? num(e, 'Vbesat', num(e, 'Vbe', 0.7)) : num(e, 'Vbe', 0.7);
        // Unión base-emisor: s·(VB-VE) = Vbe ; IB entra por B (s=+1) y sale por E
        aA(n1, k[0], cx(s)); aA(n2, k[0], cx(-s)); aA(k[0], n1, cx(s)); aA(k[0], n2, cx(-s)); aB(k[0], cx(Vbe));
        if (st === 'active') { // IC = β·IB + (β+1)·Ico
          aA(n0, k[0], cx(s * beta)); aA(n2, k[0], cx(-s * beta));
          aB(n0, cx(-s * (beta + 1) * Ico)); aB(n2, cx(s * (beta + 1) * Ico));
        } else { // saturación: s·(VC-VE) = VCEsat, IC = k[1]
          aA(n0, k[1], cx(s)); aA(n2, k[1], cx(-s)); aA(k[1], n0, cx(s)); aA(k[1], n2, cx(-s)); aB(k[1], cx(num(e, 'Vcesat', 0.2)));
        }
        break;
      }
    }
  }
  return { A, b, nodeIdx, nodes, branch, size };
}

export interface Solved { sys: System; x: Cx[]; vn: (n: string) => Cx }
export function solveSystem(c: Circuit, ctx: Ctx): Solved {
  const sys = assemble(c, ctx);
  const x = solveLinear(sys.A, sys.b);
  return { sys, x, vn: (n) => (n === '0' ? ZERO : x[sys.nodeIdx.get(n)!]) };
}

/** Resultados por componente (en DC/transitorio, valores reales; en AC, fasores en Cx). */
export function componentValues(c: Circuit, ctx: Ctx, s: Solved): Map<string, { v: Cx; i: Cx; ib?: Cx; ic?: Cx }> {
  const out = new Map<string, { v: Cx; i: Cx; ib?: Cx; ic?: Cx }>();
  for (const e of c.components) {
    const [a, b, d] = e.n; const va = s.vn(a), vb = s.vn(b), v = sub(va, vb);
    const k = s.sys.branch.get(e.id) ?? []; const st = ctx.states.get(e.id);
    let i: Cx = ZERO;
    switch (e.type) {
      case 'R': i = div(v, cx(num(e, 'R', 1))); break;
      case 'SW': i = mul(v, cx(swClosed(e, ctx.tSw ?? ctx.t ?? 0) ? 1e6 : 1e-12)); break;
      case 'V': case 'L': i = s.x[k[0]]; break;
      case 'I': i = sourceValue(e, ctx); break;
      case 'C': {
        const C = num(e, 'C', 1e-6);
        if (ctx.mode === 'dc') i = ZERO;
        else if (ctx.mode === 'ac') i = mul(cx(0, ctx.omega! * C), v);
        else {
          const trap = ctx.trap!, G = (trap ? 2 : 1) * C / ctx.dt!;
          i = cx(G * (v.re - ctx.hist!.vC.get(e.id)!) - (trap ? ctx.hist!.iC.get(e.id)! : 0));
        }
        break;
      }
      case 'D': case 'Z': i = k.length ? s.x[k[0]] : mul(v, cx(1 / num(e, 'Rr', 1e9))); break;
      case 'Q': {
        const sgn = e.p.pol === 'pnp' ? -1 : 1, ib = k.length ? s.x[k[0]] : ZERO;
        const beta = num(e, 'beta', 100), Ico = num(e, 'Ico', 0);
        const ic = st === 'active' ? cx(beta * ib.re + (beta + 1) * Ico) : st === 'sat' ? s.x[k[1]] : cx(0);
        const vce = cx(sgn * (s.vn(a).re - s.vn(d).re)); // VCE con signo real (positivo en NPN activo)
        out.set(e.id, { v: vce, i: ic, ib, ic }); continue;
      }
    }
    out.set(e.id, { v, i });
  }
  return out;
}

/** Comprueba la hipótesis de estado de cada dispositivo; devuelve la peor violación (para cambiarla) o null. */
export function worstViolation(c: Circuit, ctx: Ctx, s: Solved, vals: ReturnType<typeof componentValues>): { id: string; to: DeviceState } | null {
  let worst: { id: string; to: DeviceState; amt: number } | null = null;
  const flag = (id: string, to: DeviceState, amt: number) => { if (amt > 1e-12 && (!worst || amt > worst.amt)) worst = { id, to, amt }; };
  for (const e of c.components) {
    const st = ctx.states.get(e.id); const val = vals.get(e.id); if (!st || !val) continue;
    if (e.type === 'D') {
      const Vg = num(e, 'Vg', 0.7);
      if (st === 'off') flag(e.id, 'on', val.v.re - Vg);
      else if (val.i.re < 0) flag(e.id, 'off', -val.i.re * 1e3 + 1e-9);
    } else if (e.type === 'Z') {
      const Vg = num(e, 'Vg', 0.7), Vz = num(e, 'Vz', 5.1);
      if (st === 'off') { flag(e.id, 'on', val.v.re - Vg); flag(e.id, 'zener', -val.v.re - Vz); }
      else if (val.i.re < 0 && st === 'on') flag(e.id, 'off', -val.i.re * 1e3 + 1e-9);
      else if (val.i.re > 0 && st === 'zener') flag(e.id, 'off', val.i.re * 1e3 + 1e-9);
    } else if (e.type === 'Q') {
      const s_ = e.p.pol === 'pnp' ? -1 : 1, Vbe = num(e, 'Vbe', 0.7), Vcesat = num(e, 'Vcesat', 0.2), beta = num(e, 'beta', 100);
      const vbe = s_ * (s.vn(e.n[1]).re - s.vn(e.n[2]).re), ib = val.ib!.re, ic = val.ic!.re;
      if (st === 'cut') flag(e.id, 'active', vbe - Vbe);
      else if (st === 'active') {
        if (ib < 0) flag(e.id, 'cut', -ib * 1e3 + 1e-9);
        else flag(e.id, 'sat', Vcesat - val.v.re);
      } else if (st === 'sat') {
        if (ib < 0) flag(e.id, 'cut', -ib * 1e3 + 1e-9);
        else flag(e.id, 'active', ic - beta * ib);
      }
    }
  }
  const w = worst as { id: string; to: DeviceState } | null;
  return w ? { id: w.id, to: w.to } : null;
}
