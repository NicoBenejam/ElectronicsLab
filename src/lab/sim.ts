import { Circuit, DCResult, TranResult, ACResult, solveDC, solveTransient, solveAC, abs, argDeg, Component } from '../engine';
import { Doc } from './model';
import { buildNetlist, Netlist } from './netlist';
import { DEF, SymState } from './library';
import { fmt } from './eng';
import type { Overlay } from './Canvas';

export type Mode = 'dc' | 'tran' | 'ac';
export interface SimOk { ok: true; mode: Mode; nl: Netlist; dc?: DCResult; tran?: TranResult; ac?: ACResult; ohm: Record<string, number>; freq?: number; tStop?: number; dt?: number; vRange: [number, number]; iMax: number }
export interface SimErr { ok: false; error: string }
export type Sim = SimOk | SimErr;

/** Circuito pasivo (fuentes anuladas: V→cortocircuito, I→abierto) con `extra` añadido */
function passive(c: Circuit, extra: Component[] = [], skip: string[] = []): Circuit {
  return { components: [...c.components.filter((e) => e.type !== 'I' && !skip.includes(e.id)).map((e) => (e.type === 'V' ? { ...e, p: { kind: 'dc', V: 0 } } : e)), ...extra] };
}
/** Resistencia vista entre dos nodos con las fuentes anuladas (se inyecta 1 V y se mide la corriente) */
export function seenResistance(c: Circuit, a: string, b: string, skip: string[] = []): number {
  const r = solveDC(passive(c, [{ id: '__T', type: 'V', n: [a, b], p: { kind: 'dc', V: 1 } }, { id: '__ref', type: 'R', n: [b, '0'], p: { R: 1e12 } }], skip));
  const i = Math.abs(r.comps.__T.i); return i < 1e-12 ? Infinity : 1 / i;
}
/** Estima la duración que cubre el régimen transitorio (≈ 5τ del elemento más lento) y los ciclos de las fuentes AC */
export function suggestTime(nl: Netlist): number {
  const c = nl.circuit; let tau = 0;
  for (const e of c.components) {
    if (e.type !== 'C' && e.type !== 'L') continue;
    const a = e.n[0], b = e.n[1];
    try { const R = seenResistance(c, a, b, [e.id]); if (isFinite(R) && R > 0) tau = Math.max(tau, e.type === 'C' ? R * Number(e.p.C) : Number(e.p.L) / R); } catch { /* sin Rth fiable */ }
  }
  let t = tau > 0 ? 5 * tau : 0;
  for (const e of c.components) { if (e.type === 'V' && e.p.kind !== 'dc' && Number(e.p.freq) > 0) t = Math.max(t, 5 / Number(e.p.freq)); if (e.type === 'SW') { const off = Number(e.p.tOff); if (isFinite(off) && off < 1e8) t = Math.max(t, off + (tau > 0 ? 5 * tau : 0)); } }
  return t > 0 ? Number(t.toPrecision(2)) : 1;
}

export function runSim(doc: Doc, mode: Mode, o: { tStop?: number } = {}): Sim {
  const nl = buildNetlist(doc);
  if (!nl.circuit.components.length) return { ok: false, error: 'No hay nada que simular: añade al menos una fuente y algún componente.' };
  if (nl.warnings.some((w) => /GND/.test(w.text))) return { ok: false, error: 'Falta conectar una tierra (GND): es el nodo de referencia de las tensiones.' };
  try {
    // referencia implícita: si ningún componente toca la tierra (p. ej. sólo un óhmetro sobre resistencias), se ancla con 1 TΩ
    if (!nl.circuit.components.some((e) => e.n.includes('0'))) nl.circuit = { components: [...nl.circuit.components, { id: '__ref', type: 'R', n: [nl.circuit.components[0].n[0], '0'], p: { R: 1e12 } }] };
    const ohm: Record<string, number> = {};
    for (const m of nl.meters) if (m.kind === 'om') { const [a, b] = nl.partNodes[m.id]; if (a && b) ohm[m.id] = a === b ? 0 : seenResistance(nl.circuit, a, b); }
    const fin = (vs: number[]): [number, number] => [Math.min(0, ...vs), Math.max(0, ...vs)];
    if (mode === 'dc') {
      const dc = solveDC(nl.circuit); const vs = Object.values(dc.nodeV); const iMax = Math.max(1e-12, ...Object.values(dc.comps).map((c) => Math.abs(c.i)));
      return { ok: true, mode, nl, dc, ohm, vRange: fin(vs), iMax };
    }
    if (mode === 'ac') {
      const freqs = [...new Set(nl.circuit.components.filter((e) => e.type === 'V' && e.p.kind === 'sin').map((e) => Number(e.p.freq)))];
      if (!freqs.length) return { ok: false, error: 'El análisis en CA necesita una fuente de tensión AC o un generador sinusoidal.' };
      if (freqs.length > 1) return { ok: false, error: `El análisis fasorial exige una única frecuencia (hay ${freqs.map((f) => fmt(f, 'Hz')).join(', ')}). Usa el modo transitorio para varias frecuencias.` };
      if (!(freqs[0] > 0)) return { ok: false, error: 'La frecuencia de la fuente debe ser mayor que 0 Hz.' };
      const ac = solveAC(nl.circuit, 2 * Math.PI * freqs[0]);
      return { ok: true, mode, nl, ac, ohm, freq: freqs[0], vRange: [0, Math.max(1e-12, ...Object.values(ac.nodeV).map(abs))], iMax: Math.max(1e-12, ...Object.values(ac.comps).map((c) => c.mag.i)) };
    }
    const tStop = o.tStop && o.tStop > 0 ? o.tStop : suggestTime(nl);
    const minT = Math.min(Infinity, ...nl.circuit.components.filter((e) => e.type === 'V' && e.p.kind !== 'dc' && Number(e.p.freq) > 0).map((e) => 1 / Number(e.p.freq)));
    const dt = Math.max(tStop / 20000, Math.min(tStop / 2000, isFinite(minT) ? minT / 200 : Infinity));
    const tran = solveTransient(nl.circuit, { tStop, dt, maxPoints: 4000 });
    const nodes = Object.values(tran.nodeV).flat(); const iMax = Math.max(1e-12, ...Object.values(tran.comps).flatMap((c) => c.i.map(Math.abs)));
    return { ok: true, mode, nl, tran, ohm, tStop, dt, vRange: fin(nodes), iMax };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
}

export interface PartRes { v: number; i: number; p: number; state?: string; extra?: Record<string, number> }
export const nSamples = (s: SimOk) => (s.tran ? s.tran.t.length : 1);
export function partResult(s: SimOk, id: string, k: number): PartRes | undefined {
  if (s.dc) return s.dc.comps[id]; const c = s.tran?.comps[id]; if (!c) return undefined;
  return { v: c.v[k], i: c.i[k], p: c.p[k], state: c.state[k] };
}
export function nodeVoltages(s: SimOk, k: number): Record<string, number> {
  if (s.dc) return s.dc.nodeV; const o: Record<string, number> = { '0': 0 }; for (const [n, a] of Object.entries(s.tran?.nodeV ?? {})) o[n] = a[k]; return o;
}
const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
const mix = (t: number) => { t = Math.min(1, Math.max(0, t)); const A = [0x4f, 0x8c, 0xff], B = [0xf2, 0xb0, 0x4a]; return `rgb(${lerp(A[0], B[0], t)},${lerp(A[1], B[1], t)},${lerp(A[2], B[2], t)})`; };
const STATE_TXT: Record<string, [string, 'ok' | 'warn' | 'bad']> = { on: ['CONDUCE', 'ok'], off: ['CORTE', 'warn'], zener: ['ZENER (ruptura)', 'warn'], cut: ['CORTE', 'warn'], active: ['ACTIVA', 'ok'], sat: ['SATURACIÓN', 'ok'] };

/** Construye lo que el lienzo dibuja encima del circuito en el instante k */
export function overlayFor(s: SimOk, doc: Doc, k: number): Overlay {
  const nl = s.nl, ov: Overlay = { netColor: {}, partState: {}, partLabels: {}, flow: {}, badge: {}, netOf: nl.netName, polarity: true, flowNorm: {}, ac: !!s.ac };
  const [lo, hi] = s.vRange;
  if (s.ac) { for (const [n, v] of Object.entries(s.ac.nodeV)) ov.netColor![n] = mix(hi > 0 ? abs(v) / hi : 0.5); }
  else for (const [n, v] of Object.entries(nodeVoltages(s, k))) ov.netColor![n] = hi > lo ? mix((v - lo) / (hi - lo)) : 'var(--ink)';
  for (const part of doc.parts) {
    const def = DEF.get(part.kind); if (!def) continue; const id = part.id, ref = nl.ref[id], st: SymState = {}; const L: string[] = [];
    if (part.kind === 'om') { const r = s.ohm[id]; L.push(r === undefined ? 'R = ?' : isFinite(r) ? `R = ${fmt(r, 'Ω')}` : 'R = ∞ (abierto)'); ov.partLabels![id] = L; continue; }
    if (s.ac) {
      const c = s.ac.comps[id]; if (!c || part.kind === 'gnd') continue;
      const an = (x: number) => { const r = Math.round(x * 10) / 10; return (r === 0 ? 0 : r).toFixed(1); };
      if (part.kind === 'vm') L.push(`V = ${fmt(c.mag.v, 'V')} ∠${an(c.phaseDeg.v)}°`);
      else if (part.kind === 'am') L.push(`I = ${fmt(c.mag.i, 'A')} ∠${an(c.phaseDeg.i)}°`);
      else { L.push(`V ${fmt(c.mag.v, 'V')} ∠${an(c.phaseDeg.v)}°`, `I ${fmt(c.mag.i, 'A')} ∠${an(c.phaseDeg.i)}°`); }
      ov.flow![id] = c.mag.i > 1e-12 ? 1 : 0; ov.flowNorm![id] = c.mag.i / s.iMax; st.charge = c.mag.i / s.iMax; ov.partState![id] = st; ov.partLabels![id] = L; continue;
    }
    const r = partResult(s, id, k); if (!r) continue;
    if (part.kind === 'vm') L.push(`V = ${fmt(r.v, 'V')}`);
    else if (part.kind === 'am') L.push(`I = ${fmt(r.i, 'A')}`);
    else if (part.kind !== 'gnd' && part.kind !== 'scope') {
      L.push(`V_${ref}: ${fmt(r.v, 'V')}`, `I_${ref}: ${fmt(r.i, 'A')}`);
      const src = part.kind === 'vdc' || part.kind === 'vac' || part.kind === 'gen' || part.kind === 'idc';
      L.push(`P_${ref}: ${fmt(Math.abs(r.p), 'W')}${src ? (r.p < 0 ? ' (suministra)' : ' (absorbe)') : ''}`);
    }
    ov.partLabels![id] = L; ov.flow![id] = Math.abs(r.i) > s.iMax * 1e-4 ? r.i : 0; ov.flowNorm![id] = Math.abs(r.i) / s.iMax; st.current = r.i; st.charge = Math.min(1, Math.abs(r.i) / s.iMax);
    if (part.kind === 'c' || part.kind === 'cpol') st.charge = Math.min(1, Math.abs(r.v) / Math.max(1e-9, Number(part.props.Vr) || Math.abs(hi) || 1, 1e-9));
    if (['d', 'dreal', 'led', 'zener'].includes(part.kind)) { st.on = r.state === 'on' || r.state === 'zener'; const t = STATE_TXT[r.state ?? 'off']; if (t) ov.badge![id] = { text: t[0], tone: t[1] }; }
    if (part.kind === 'npn' || part.kind === 'pnp') { st.region = r.state; const t = STATE_TXT[r.state ?? 'cut']; if (t) ov.badge![id] = { text: t[0], tone: t[1] }; }
    if (part.kind === 'r') { if (Math.abs(r.p) > Number(part.props.P) * 1.0001) ov.badge![id] = { text: 'SOBRECARGA', tone: 'bad' }; else if (Math.abs(r.v) > Number(part.props.Vmax)) ov.badge![id] = { text: 'V > Vmáx', tone: 'bad' }; }
    if ((part.kind === 'c' || part.kind === 'cpol') && Math.abs(r.v) > Number(part.props.Vr)) ov.badge![id] = { text: 'V > Vnominal', tone: 'bad' };
    if (part.kind === 'led' && st.on) { if (r.i > 0.03) ov.badge![id] = { text: 'SOBRECORRIENTE', tone: 'bad' }; else if (r.i > 0.001) ov.badge![id] = { text: 'ENCENDIDO', tone: 'ok' }; }
    ov.partState![id] = st;
  }
  return ov;
}
void argDeg;
