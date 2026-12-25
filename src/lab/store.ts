import { useSyncExternalStore } from 'react';
import { Doc, Part, Wire, Pt, Props, emptyDoc, absTerminals, samePt, uid } from './model';
import { DEF, terminalsOf } from './library';

export type Tool = 'select' | 'wire' | 'pan';
export interface LabState { doc: Doc; sel: string[]; canUndo: boolean; canRedo: boolean; view: { x: number; y: number; zoom: number }; tool: Tool; placing: string | null; version: number }
const KEY = 'electronics-lab:lab-doc';
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x, (_k, v) => (v === Infinity ? '__inf__' : v)), (_k, v) => (v === '__inf__' ? Infinity : v));

class LabStore {
  private doc: Doc = emptyDoc(); private sel: string[] = []; private past: Doc[] = []; private future: Doc[] = [];
  private view = { x: 120, y: 80, zoom: 1 }; private tool: Tool = 'select'; private placing: string | null = null; private version = 0;
  private subs = new Set<() => void>(); private snap!: LabState; private base: Doc | null = null; private pushed = false; private clip: { parts: Part[]; wires: Wire[] } | null = null;
  constructor() { try { const raw = localStorage.getItem(KEY); if (raw) { const d = JSON.parse(raw) as Doc; if (Array.isArray(d.parts) && Array.isArray(d.wires)) this.doc = { parts: d.parts.filter((p) => p && DEF.has(p.kind) && typeof p.x === 'number' && typeof p.y === 'number' && p.props), wires: d.wires.filter((w) => w && w.a && w.b) }; } } catch { /* sin persistencia */ } this.refresh(false); }
  private refresh(save = true) {
    this.version++;
    this.snap = { doc: this.doc, sel: this.sel, canUndo: this.past.length > 0, canRedo: this.future.length > 0, view: this.view, tool: this.tool, placing: this.placing, version: this.version };
    if (save) try { localStorage.setItem(KEY, JSON.stringify(this.doc)); } catch { /* ignorar */ }
    this.subs.forEach((f) => f());
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => this.subs.delete(f); };
  get = () => this.snap;
  // --- historial ---
  commit(next: Doc) { this.past.push(this.doc); if (this.past.length > 200) this.past.shift(); this.future = []; this.doc = next; this.refresh(); }
  startGesture() { this.base = this.doc; this.pushed = false; }
  /** Aplica un cambio durante un gesto (arrastre) creando una sola entrada de historial */
  applyGesture(next: Doc) { if (!this.pushed && this.base) { this.past.push(this.base); this.future = []; this.pushed = true; } this.doc = next; this.refresh(); }
  gestureBase() { return this.base ?? this.doc; }
  endGesture() { this.base = null; this.pushed = false; }
  undo() { const p = this.past.pop(); if (!p) return; this.future.push(this.doc); this.doc = p; this.sel = this.sel.filter((id) => this.exists(id)); this.refresh(); }
  redo() { const f = this.future.pop(); if (!f) return; this.past.push(this.doc); this.doc = f; this.refresh(); }
  private exists = (id: string) => this.doc.parts.some((p) => p.id === id) || this.doc.wires.some((w) => w.id === id);
  // --- estado de UI ---
  select(ids: string[]) { this.sel = ids; this.refresh(false); }
  setTool(t: Tool) { this.tool = t; this.placing = null; this.refresh(false); }
  setPlacing(k: string | null) { this.placing = k; if (k) this.tool = 'select'; this.refresh(false); }
  setView(v: Partial<LabState['view']>) { this.view = { ...this.view, ...v }; this.refresh(false); }
  // --- edición ---
  nextRef(kind: string, doc = this.doc) { const pre = DEF.get(kind)!.prefix; const used = new Set(doc.parts.map((p) => String(p.props.ref))); let i = 1; while (used.has(`${pre}${i}`)) i++; return `${pre}${i}`; }
  addPart(kind: string, at: Pt, rot = 0): string {
    const d = DEF.get(kind)!; const part: Part = { id: uid('p'), kind, x: at.x, y: at.y, rot, props: { ...d.defaults, ref: kind === 'gnd' ? 'GND' : this.nextRef(kind) } };
    this.commit({ ...this.doc, parts: [...this.doc.parts, part] }); this.sel = [part.id]; this.refresh(false); return part.id;
  }
  setProps(id: string, props: Props) { this.commit({ ...this.doc, parts: this.doc.parts.map((p) => (p.id === id ? { ...p, props: { ...p.props, ...props } } : p)) }); }
  addWires(segs: [Pt, Pt][]) {
    const ws = segs.filter(([a, b]) => !samePt(a, b)).map(([a, b]) => ({ id: uid('w'), a, b }));
    if (!ws.length) return; const dup = (w: Wire) => this.doc.wires.some((x) => (samePt(x.a, w.a) && samePt(x.b, w.b)) || (samePt(x.a, w.b) && samePt(x.b, w.a)));
    const fresh = ws.filter((w) => !dup(w)); if (fresh.length) this.commit({ ...this.doc, wires: [...this.doc.wires, ...fresh] });
  }
  deleteSel() { if (!this.sel.length) return; const s = new Set(this.sel); this.commit({ parts: this.doc.parts.filter((p) => !s.has(p.id)), wires: this.doc.wires.filter((w) => !s.has(w.id)) }); this.sel = []; this.refresh(false); }
  /** Reconstruye el documento moviendo/girando partes y arrastrando consigo los extremos de cables unidos a sus terminales */
  transformParts(base: Doc, ids: Set<string>, f: (p: Part) => Part, wireIds: Set<string> = new Set(), d?: Pt): Doc {
    const moved = new Map<string, Pt>(); // clave de punto antiguo -> punto nuevo
    const parts = base.parts.map((p) => { if (!ids.has(p.id)) return p; const np = f(p); const o = absTerminals(p, terminalsOf), n = absTerminals(np, terminalsOf); o.forEach((t, i) => moved.set(`${t.x},${t.y}`, n[i])); return np; });
    const wires: Wire[] = [];
    for (const w of base.wires) {
      let a = w.a, b = w.b;
      if (wireIds.has(w.id) && d) { a = { x: a.x + d.x, y: a.y + d.y }; b = { x: b.x + d.x, y: b.y + d.y }; }
      else { a = moved.get(`${a.x},${a.y}`) ?? a; b = moved.get(`${b.x},${b.y}`) ?? b; }
      const wasH = w.a.y === w.b.y, wasV = w.a.x === w.b.x, nowDiag = a.x !== b.x && a.y !== b.y;
      if (nowDiag && (wasH || wasV)) { // mantener el cable ortogonal: se inserta un codo
        const c: Pt = wasH ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
        wires.push({ ...w, a, b: c }, { id: `${w.id}~e`, a: c, b });
      } else wires.push({ ...w, a, b });
    }
    return { parts, wires };
  }
  rotateSel() { if (!this.sel.length) return; const ids = new Set(this.sel); this.commit(this.transformParts(this.doc, ids, (p) => ({ ...p, rot: (p.rot + 1) % 4 }))); }
  copy() { const s = new Set(this.sel); this.clip = clone({ parts: this.doc.parts.filter((p) => s.has(p.id)), wires: this.doc.wires.filter((w) => s.has(w.id)) }); }
  paste() {
    if (!this.clip || (!this.clip.parts.length && !this.clip.wires.length)) return; const c = clone(this.clip); const off = { x: 2, y: 2 };
    const doc: Doc = { parts: [...this.doc.parts], wires: [...this.doc.wires] }; const ids: string[] = [];
    for (const p of c.parts) { const np = { ...p, id: uid('p'), x: p.x + off.x, y: p.y + off.y, props: { ...p.props, ref: p.kind === 'gnd' ? 'GND' : this.nextRef(p.kind, doc) } }; doc.parts.push(np); ids.push(np.id); }
    for (const w of c.wires) { const nw = { id: uid('w'), a: { x: w.a.x + off.x, y: w.a.y + off.y }, b: { x: w.b.x + off.x, y: w.b.y + off.y } }; doc.wires.push(nw); ids.push(nw.id); }
    this.clip = clone({ parts: c.parts.map((p) => ({ ...p, x: p.x + off.x, y: p.y + off.y })), wires: c.wires.map((w) => ({ ...w, a: { x: w.a.x + off.x, y: w.a.y + off.y }, b: { x: w.b.x + off.x, y: w.b.y + off.y } })) });
    this.commit(doc); this.sel = ids; this.refresh(false);
  }
  clear() { if (this.doc.parts.length || this.doc.wires.length) { this.commit(emptyDoc()); this.sel = []; this.refresh(false); } }
  /** Carga un circuito completo (ejercicios, retos, ejemplos) */
  load(doc: Doc) { this.past = []; this.future = []; this.doc = clone(doc); this.sel = []; this.refresh(); }
}
export const lab = new LabStore();
export const useLab = () => useSyncExternalStore(lab.subscribe, lab.get);
