import { Circuit, Component } from '../engine';
import { Doc, Pt, absTerminals, connectivity, key } from './model';
import { DEF, terminalsOf } from './library';

export interface Warning { partId?: string; text: string }
export interface Netlist {
  circuit: Circuit; warnings: Warning[];
  netName: (p: Pt) => string | undefined;                 // nombre de la red ('0' = tierra)
  partNodes: Record<string, (string | undefined)[]>;      // redes de cada terminal de cada parte
  meters: { id: string; kind: 'vm' | 'am' | 'om' }[];
  scopes: { id: string; ch: (string | undefined)[] }[];
  hasAC: boolean; hasTimedSwitch: boolean;
  ref: Record<string, string>;
}
const n = (v: unknown, d = 0) => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v !== '' && isFinite(+v) ? +v : d);

export function buildNetlist(doc: Doc): Netlist {
  const conn = connectivity(doc, terminalsOf, ['gnd']);
  const names = new Map<string, string>(); let k = 0;
  const gndPart = doc.parts.find((p) => p.kind === 'gnd');
  if (gndPart) { const r = conn.netOf(absTerminals(gndPart, terminalsOf)[0]); if (r) names.set(r, '0'); }
  const netName = (p: Pt) => { const r = conn.netOf(p); if (!r) return undefined; if (!names.has(r)) names.set(r, `n${++k}`); return names.get(r)!; };
  const warnings: Warning[] = []; const comps: Component[] = [];
  const partNodes: Record<string, (string | undefined)[]> = {}; const meters: Netlist['meters'] = []; const scopes: Netlist['scopes'] = [];
  const ref: Record<string, string> = {}; let hasAC = false, hasTimedSwitch = false;
  if (!gndPart && doc.parts.length) warnings.push({ text: 'Falta conectar una tierra (GND): es el nodo de referencia de las tensiones.' });
  for (const part of doc.parts) {
    const def = DEF.get(part.kind); if (!def) continue;
    ref[part.id] = String(part.props.ref ?? part.id);
    const terms = absTerminals(part, terminalsOf);
    const nodes = terms.map(netName); partNodes[part.id] = nodes;
    terms.forEach((t, i) => { if (conn.netSize(t) <= 1 && part.kind !== 'gnd') warnings.push({ partId: part.id, text: `${ref[part.id]}: terminal ${def.termNames[i]} sin conectar.` }); });
    const q = part.props; const id = part.id; const nn = nodes as string[];
    switch (part.kind) {
      case 'r': comps.push({ id, type: 'R', n: nn, p: { R: Math.max(n(q.R, 1), 1e-9) } }); break;
      case 'vdc': comps.push({ id, type: 'V', n: nn, p: { kind: 'dc', V: n(q.V) * (String(q.pol) === '-1' ? -1 : 1) } }); break;
      case 'idc': comps.push({ id, type: 'I', n: nn, p: { kind: 'dc', I: n(q.I) * (String(q.pol) === '-1' ? -1 : 1) } }); break;
      case 'vac': case 'gen': hasAC = true; comps.push({ id, type: 'V', n: nn, p: { kind: String(q.wave) === 'square' ? 'square' : 'sin', amp: n(q.amp), freq: n(q.freq), phase: n(q.phase), offset: n(q.offset), duty: n(q.duty, 0.5) } }); break;
      case 'sw': { const m = String(q.closed); if (m === 't') hasTimedSwitch = true;
        comps.push({ id, type: 'SW', n: nn, p: m === '1' ? { tOn: 0, tOff: Infinity } : m === 't' ? { tOn: n(q.tOn), tOff: n(q.tOff, 1e9) } : { tOn: Infinity, tOff: Infinity } }); break; }
      case 'c': case 'cpol': comps.push({ id, type: 'C', n: nn, p: { C: Math.max(n(q.C, 1e-6), 1e-18), v0: n(q.v0) } }); break;
      case 'l': comps.push({ id, type: 'L', n: nn, p: { L: Math.max(n(q.L, 1e-3), 1e-12), i0: n(q.i0) } }); break;
      case 'd': comps.push({ id, type: 'D', n: nn, p: { Vg: 0, Rf: 0, Rr: 1e9 } }); break;
      case 'dreal': case 'led': comps.push({ id, type: 'D', n: nn, p: { Vg: n(q.Vg, 0.7), Rf: n(q.Rf), Rr: n(q.Rr, 1e9) } }); break;
      case 'zener': comps.push({ id, type: 'Z', n: nn, p: { Vg: n(q.Vg, 0.7), Rf: n(q.Rf), Rr: n(q.Rr, 1e9), Vz: n(q.Vz, 5.1), rz: n(q.rz) } }); break;
      case 'npn': case 'pnp': comps.push({ id, type: 'Q', n: nn, p: { pol: part.kind, beta: n(q.beta, 100), Vbe: n(q.Vbe, 0.7), Vbesat: n(q.Vbesat, 0.8), Vcesat: n(q.Vcesat, 0.2) } }); break;
      case 'vm': meters.push({ id, kind: 'vm' }); comps.push({ id, type: 'R', n: nn, p: { R: n(q.Rin, 1e7) } }); break;
      case 'am': meters.push({ id, kind: 'am' }); comps.push({ id, type: 'V', n: nn, p: { kind: 'dc', V: 0 } }); break;
      case 'om': meters.push({ id, kind: 'om' }); break; // se evalúa aparte (análisis con circuito pasivo)
      case 'scope': scopes.push({ id, ch: nodes }); break;
    }
  }
  // un elemento con todos sus terminales en la misma red se avisa (cortocircuito del componente)
  for (const c of comps) if (c.n.length >= 2 && c.n.every((x) => x === c.n[0]) && c.type !== 'SW') warnings.push({ partId: c.id, text: `${ref[c.id]}: todos sus terminales están en el mismo nodo (cortocircuito).` });
  return { circuit: { components: comps.filter((c) => c.n.every((x) => x !== undefined)) }, warnings, netName, partNodes, meters, scopes, hasAC, hasTimedSwitch, ref };
}
void key;
