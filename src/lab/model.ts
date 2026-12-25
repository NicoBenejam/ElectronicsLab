export const G = 20; // px por unidad de rejilla
export type Props = Record<string, number | string>;
export interface Pt { x: number; y: number }
export interface Part { id: string; kind: string; x: number; y: number; rot: number; props: Props }
export interface Wire { id: string; a: Pt; b: Pt }
export interface Doc { parts: Part[]; wires: Wire[] }
export const emptyDoc = (): Doc => ({ parts: [], wires: [] });

/** Gira un vector de rejilla r·90° (sentido horario en pantalla, y hacia abajo). */
export const rotate = (p: Pt, r: number): Pt => { let { x, y } = p; for (let i = 0; i < ((r % 4) + 4) % 4; i++) [x, y] = [-y, x]; return { x, y }; };
export const key = (p: Pt) => `${p.x},${p.y}`;
export const samePt = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;

export type TerminalsOf = (kind: string) => Pt[];
export const absTerminals = (part: Part, term: TerminalsOf): Pt[] => term(part.kind).map((t) => { const r = rotate(t, part.rot); return { x: part.x + r.x, y: part.y + r.y }; });

const onSegment = (w: Wire, p: Pt) => {
  const { a, b } = w;
  if (a.x === b.x && p.x === a.x) return p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
  if (a.y === b.y && p.y === a.y) return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x);
  return false;
};

export interface Connectivity {
  netOf: (p: Pt) => string | undefined;          // red de un punto de rejilla
  nets: Map<string, Pt[]>;                          // puntos de cada red
  junctions: Pt[]; netSize: (p: Pt) => number;   // nº de terminales y extremos de cable en la red de ese punto
                                   // puntos donde hay ≥3 conexiones (se dibuja punto)
  wireNet: Map<string, string>;
}
/** Calcula las redes eléctricas: extremos de cables y terminales unidos; terminal o extremo sobre el interior de un cable también conecta. Los cruces simples NO conectan. */
export function connectivity(doc: Doc, term: TerminalsOf, groundKinds: string[] = ['gnd']): Connectivity {
  const parent = new Map<string, string>();
  const find = (k: string): string => { let r = k; while (parent.get(r) !== r) r = parent.get(r)!; let c = k; while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
  const add = (p: Pt) => { const k = key(p); if (!parent.has(k)) parent.set(k, k); return k; };
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const special: Pt[] = []; const count = new Map<string, number>();
  const bump = (p: Pt) => count.set(key(p), (count.get(key(p)) ?? 0) + 1);
  let gnd: string | null = null;
  for (const part of doc.parts) for (const t of absTerminals(part, term)) {
    special.push(t); const k = add(t); bump(t);
    if (groundKinds.includes(part.kind)) { if (gnd) union(gnd, k); else gnd = k; }
  }
  for (const w of doc.wires) { special.push(w.a, w.b); union(add(w.a), add(w.b)); bump(w.a); bump(w.b); }
  for (const w of doc.wires) for (const p of special) if (onSegment(w, p)) { union(add(w.a), add(p)); }
  const nets = new Map<string, Pt[]>();
  for (const p of special) { const r = find(add(p)); const arr = nets.get(r) ?? []; if (!arr.some((q) => samePt(q, p))) arr.push(p); nets.set(r, arr); }
  const junctions: Pt[] = [];
  for (const p of special) { // punto con ≥3 conexiones, o extremo de cable apoyado sobre el interior de otro
    const incident = count.get(key(p)) ?? 0;
    const inner = doc.wires.filter((w) => onSegment(w, p) && !samePt(w.a, p) && !samePt(w.b, p)).length;
    if ((incident >= 3 || (incident >= 1 && inner >= 1)) && !junctions.some((q) => samePt(q, p))) junctions.push(p);
  }
  const size = new Map<string, number>(); for (const [k] of parent) { /* inicializa */ void k; }
  for (const [k, c] of count) { const r = find(k); size.set(r, (size.get(r) ?? 0) + c); }
  const wireNet = new Map<string, string>(); for (const w of doc.wires) wireNet.set(w.id, find(add(w.a)));
  return { netOf: (p) => (parent.has(key(p)) ? find(key(p)) : undefined), nets, junctions, wireNet, netSize: (p) => (parent.has(key(p)) ? size.get(find(key(p))) ?? 0 : 0) };
}

let counter = 0;
export const uid = (p: string) => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`;
