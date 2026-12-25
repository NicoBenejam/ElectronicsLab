import { useEffect, useMemo, useRef, useState } from 'react';
import { G, Part, Pt, absTerminals, connectivity, rotate, samePt } from './model';
import { DEF, SymState, terminalsOf } from './library';
import { lab, useLab } from './store';

export interface Overlay {
  netColor?: Record<string, string>; partState?: Record<string, SymState>; partLabels?: Record<string, string[]>;
  flow?: Record<string, number>; badge?: Record<string, { text: string; tone: 'ok' | 'warn' | 'bad' }>; netOf?: (p: Pt) => string | undefined; time?: number; polarity?: boolean; highlight?: string[]; flowNorm?: Record<string, number>; ac?: boolean; speed?: number;
}
const EXT: Record<string, [number, number, number, number]> = { gnd: [-14, -2, 14, 24], scope: [-62, -36, 42, 36], npn: [-42, -42, 34, 42], pnp: [-42, -42, 34, 42] };
export function partBBox(p: Part): [number, number, number, number] {
  const [x0, y0, x1, y1] = EXT[p.kind] ?? [-42, -18, 42, 18];
  const cs = [rotate({ x: x0, y: y0 }, p.rot), rotate({ x: x1, y: y0 }, p.rot), rotate({ x: x1, y: y1 }, p.rot), rotate({ x: x0, y: y1 }, p.rot)];
  const xs = cs.map((c) => c.x), ys = cs.map((c) => c.y);
  return [p.x * G + Math.min(...xs), p.y * G + Math.min(...ys), p.x * G + Math.max(...xs), p.y * G + Math.max(...ys)];
}
const segDist = (p: { x: number; y: number }, a: Pt, b: Pt) => {
  const ax = a.x * G, ay = a.y * G, bx = b.x * G, by = b.y * G, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / l2)) : 0; return Math.hypot(p.x - (ax + t * dx), p.y - (ay + t * dy));
};
/** Puntos animados que indican el sentido real de la corriente (de a hacia b si la corriente es positiva) */
function flowOf(p: Part, ov: Overlay) {
  const i = ov.flow?.[p.id]; if (!i || ['gnd', 'scope', 'sw'].includes(p.kind) && !i) return null;
  const n = ov.flowNorm?.[p.id] ?? 0.5, dur = (1.8 - 1.4 * Math.sqrt(Math.min(1, Math.max(0.02, n)))) / (ov.speed ?? 1), dir = i > 0 ? 'normal' : 'reverse';
  const st = { animationDuration: `${dur}s`, animationDirection: ov.ac ? 'alternate' : dir } as React.CSSProperties; const cls = ov.ac ? 'flow flow-ac' : 'flow';
  if (p.kind === 'npn' || p.kind === 'pnp') { const rv = p.kind === 'pnp' ? (i > 0 ? 'reverse' : 'normal') : dir; const s2 = { ...st, animationDirection: rv } as React.CSSProperties;
    return <g fill="none" stroke="var(--amp)" strokeWidth="3" strokeLinecap="round"><path className={cls} style={s2} d="M20 -40V-26L-10 -8" /><path className={cls} style={s2} d="M-10 8L20 26V40" /></g>; }
  return <path className={cls} style={st} d="M-40 0H40" fill="none" stroke="var(--amp)" strokeWidth="3" strokeLinecap="round" />;
}
const route = (a: Pt, b: Pt): [Pt, Pt][] => {
  if (a.x === b.x || a.y === b.y) return [[a, b]];
  const c: Pt = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x: b.x, y: a.y } : { x: a.x, y: b.y }; return [[a, c], [c, b]];
};

export function Canvas({ overlay, onHover }: { overlay?: Overlay | null; onHover?: (p: Pt | null) => void }) {
  const st = useLab(); const { doc, sel, view, tool, placing } = st;
  const svgRef = useRef<SVGSVGElement>(null);
  const conn = useMemo(() => connectivity(doc, terminalsOf, ['gnd']), [doc]);
  const [cursor, setCursor] = useState<Pt | null>(null); const [pending, setPending] = useState<Pt | null>(null);
  const [box, setBox] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  const [hoverNet, setHoverNet] = useState<string | undefined>();
  const drag = useRef<null | { type: 'pan'; sx: number; sy: number; vx: number; vy: number } | { type: 'move'; g0: Pt } | { type: 'box' } | { type: 'wire'; down: Pt }>(null);
  const space = useRef(false);
  const selSet = useMemo(() => new Set(sel), [sel]);

  const toWorld = (e: { clientX: number; clientY: number }) => { const r = svgRef.current!.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.zoom, y: (e.clientY - r.top - view.y) / view.zoom }; };
  const toGrid = (w: { x: number; y: number }): Pt => ({ x: Math.round(w.x / G), y: Math.round(w.y / G) });
  const terminalAt = (w: { x: number; y: number }): Pt | null => { const r = 9 / view.zoom; for (const p of doc.parts) for (const t of absTerminals(p, terminalsOf)) if (Math.hypot(t.x * G - w.x, t.y * G - w.y) <= r) return t; return null; };
  const partAt = (w: { x: number; y: number }) => { for (let i = doc.parts.length - 1; i >= 0; i--) { const [x0, y0, x1, y1] = partBBox(doc.parts[i]); if (w.x >= x0 && w.x <= x1 && w.y >= y0 && w.y <= y1) return doc.parts[i]; } return null; };
  const wireAt = (w: { x: number; y: number }) => doc.wires.find((x) => segDist(w, x.a, x.b) <= 6 / view.zoom) ?? null;
  const connectsAt = (g: Pt) => doc.parts.some((p) => absTerminals(p, terminalsOf).some((t) => samePt(t, g))) || doc.wires.some((w) => samePt(w.a, g) || samePt(w.b, g) || segDist({ x: g.x * G, y: g.y * G }, w.a, w.b) < 0.5);
  const commitWire = (a: Pt, b: Pt) => lab.addWires(route(a, b));

  useEffect(() => { // zoom con la rueda (listener no pasivo)
    const el = svgRef.current!; const f = (e: WheelEvent) => { e.preventDefault(); const v = lab.get().view; const r = el.getBoundingClientRect();
      const z = Math.min(3, Math.max(0.3, v.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); const mx = e.clientX - r.left, my = e.clientY - r.top;
      lab.setView({ zoom: z, x: mx - ((mx - v.x) / v.zoom) * z, y: my - ((my - v.y) / v.zoom) * z }); };
    el.addEventListener('wheel', f, { passive: false }); return () => el.removeEventListener('wheel', f);
  }, []);
  useEffect(() => { // atajos
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t && ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return;
      const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (e.code === 'Space') { space.current = true; e.preventDefault(); }
      else if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? lab.redo() : lab.undo(); }
      else if (ctrl && k === 'y') { e.preventDefault(); lab.redo(); }
      else if (ctrl && k === 'a') { e.preventDefault(); const d = lab.get().doc; lab.select([...d.parts.map((p) => p.id), ...d.wires.map((w) => w.id)]); }
      else if (ctrl && k === 'c') lab.copy(); else if (ctrl && k === 'v') { e.preventDefault(); lab.paste(); }
      else if (k === 'delete' || k === 'backspace') { e.preventDefault(); lab.deleteSel(); }
      else if (k === 'escape') { setPending(null); lab.setPlacing(null); lab.select([]); lab.setTool('select'); }
      else if (!ctrl && k === 'r') lab.rotateSel(); else if (!ctrl && k === 'w') lab.setTool('wire'); else if (!ctrl && k === 's') lab.setTool('select');
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') space.current = false; };
    addEventListener('keydown', down); addEventListener('keyup', up); return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); };
  }, []);

  const onDown = (e: React.PointerEvent) => {
    svgRef.current!.setPointerCapture(e.pointerId); const w = toWorld(e), g = toGrid(w);
    if (e.button === 1 || e.button === 2 || tool === 'pan' || space.current) { drag.current = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; return; }
    if (placing) { const id = lab.addPart(placing, g); void id; return; }
    const term = terminalAt(w);
    if (tool === 'wire' || term || pending) {
      const at = term ?? g;
      if (!pending) { setPending(at); drag.current = { type: 'wire', down: at }; }
      else { commitWire(pending, at); setPending(connectsAt(at) ? null : at); drag.current = null; }
      return;
    }
    const part = partAt(w);
    if (part) { const add = e.shiftKey; lab.select(add ? (selSet.has(part.id) ? sel.filter((i) => i !== part.id) : [...sel, part.id]) : selSet.has(part.id) ? sel : [part.id]);
      lab.startGesture(); drag.current = { type: 'move', g0: g }; return; }
    const wire = wireAt(w);
    if (wire) { lab.select(e.shiftKey ? [...sel, wire.id] : [wire.id]); lab.startGesture(); drag.current = { type: 'move', g0: g }; return; }
    if (!e.shiftKey) lab.select([]); setBox({ a: w, b: w }); drag.current = { type: 'box' };
  };
  const onMove = (e: React.PointerEvent) => {
    const w = toWorld(e), g = toGrid(w); setCursor(g); onHover?.(g);
    const d = drag.current;
    if (d?.type === 'pan') { lab.setView({ x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }); return; }
    if (d?.type === 'move') {
      const dx = g.x - d.g0.x, dy = g.y - d.g0.y; const base = lab.gestureBase();
      const ids = new Set(sel.filter((i) => base.parts.some((p) => p.id === i))), wids = new Set(sel.filter((i) => base.wires.some((x) => x.id === i)));
      lab.applyGesture(lab.transformParts(base, ids, (p) => ({ ...p, x: p.x + dx, y: p.y + dy }), wids, { x: dx, y: dy })); return;
    }
    if (d?.type === 'box') setBox((b) => (b ? { ...b, b: w } : b));
    const t = terminalAt(w); const wi = wireAt(w); setHoverNet(t ? conn.netOf(t) : wi ? conn.wireNet.get(wi.id) : undefined);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null; const w = toWorld(e), g = toGrid(w);
    if (d?.type === 'move') lab.endGesture();
    if (d?.type === 'wire' && pending && !samePt(pending, g) && Math.hypot(w.x - d.down.x * G, w.y - d.down.y * G) > 8) { commitWire(pending, g); setPending(null); }
    if (d?.type === 'box' && box) {
      const x0 = Math.min(box.a.x, w.x), x1 = Math.max(box.a.x, w.x), y0 = Math.min(box.a.y, w.y), y1 = Math.max(box.a.y, w.y);
      const ids = [...doc.parts.filter((p) => { const [a, b, c, dd] = partBBox(p); return a < x1 && c > x0 && b < y1 && dd > y0; }).map((p) => p.id),
        ...doc.wires.filter((x) => [x.a, x.b].every((q) => q.x * G >= x0 && q.x * G <= x1 && q.y * G >= y0 && q.y * G <= y1)).map((x) => x.id)];
      lab.select(e.shiftKey ? [...new Set([...sel, ...ids])] : ids);
    }
    setBox(null);
  };
  const onDbl = (e: React.MouseEvent) => {
    const w = toWorld(e); if (pending) { setPending(null); return; }
    const p = partAt(w); if (p?.kind === 'sw') lab.setProps(p.id, { closed: String(p.props.closed) === '1' ? '0' : '1' });
  };
  const onDrop = (e: React.DragEvent) => { e.preventDefault(); const k = e.dataTransfer.getData('text/kind'); if (k && DEF.has(k)) lab.addPart(k, toGrid(toWorld(e))); };

  const ov = overlay ?? {};
  const rects = doc.parts.map((p) => ({ p, bb: partBBox(p) }));
  const ctr = doc.parts.length ? { x: doc.parts.reduce((a, p) => a + p.x, 0) / doc.parts.length, y: doc.parts.reduce((a, p) => a + p.y, 0) / doc.parts.length } : { x: 0, y: 0 };
  const preview = pending && cursor ? route(pending, cursor) : [];
  const cursorStyle = tool === 'pan' ? 'grab' : tool === 'wire' || pending ? 'crosshair' : placing ? 'copy' : 'default';
  return (
    <svg ref={svgRef} className="h-full w-full touch-none select-none" style={{ cursor: cursorStyle, background: 'var(--bg)' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
      onDoubleClick={onDbl} onContextMenu={(e) => { e.preventDefault(); setPending(null); }} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onPointerLeave={() => { setCursor(null); onHover?.(null); }}>
      <defs><pattern id="grid" width={G * view.zoom} height={G * view.zoom} patternUnits="userSpaceOnUse" x={view.x} y={view.y}><circle cx="1" cy="1" r="1" fill="var(--line)" /></pattern></defs>
      <rect width="100%" height="100%" fill="url(#grid)" />
      <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`} style={{ color: 'var(--ink)' }}>
        {doc.wires.map((w) => {
          const net = conn.wireNet.get(w.id), hot = hoverNet !== undefined && net === hoverNet, s = selSet.has(w.id);
          const col = s ? 'var(--accent)' : hot ? 'var(--accent)' : ov.netColor && ov.netOf ? (ov.netColor[ov.netOf(w.a) ?? ''] ?? 'var(--ink)') : 'var(--ink)';
          return <line key={w.id} x1={w.a.x * G} y1={w.a.y * G} x2={w.b.x * G} y2={w.b.y * G} stroke={col} strokeWidth={s || hot ? 3 : 2.2} strokeLinecap="round" />;
        })}
        {conn.junctions.map((j, i) => <circle key={i} cx={j.x * G} cy={j.y * G} r="4" fill={hoverNet !== undefined && conn.netOf(j) === hoverNet ? 'var(--accent)' : 'var(--ink)'} />)}
        {rects.map(({ p, bb }) => {
          const def = DEF.get(p.kind)!, s = selSet.has(p.id), stt = ov.partState?.[p.id], vertical = p.rot % 2 === 1;
          const side = vertical || p.kind === 'npn' || p.kind === 'pnp'; const lines0 = 2 + (ov.partLabels?.[p.id]?.length ?? 0);
          const near = (dir: number) => Math.min(...doc.parts.filter((o) => o.id !== p.id && Math.abs(o.y - p.y) <= 6 && (o.x - p.x) * dir > 0).map((o) => Math.abs(o.x - p.x)), 99);
          const gl = near(-1), gr = near(1), left = side && (gl === gr ? p.x < ctr.x - 0.01 : gl > gr), below = !side && p.y > ctr.y + 0.01;
          const lx = side ? (left ? bb[0] - 8 : bb[2] + 8) : (bb[0] + bb[2]) / 2, ly = side ? (bb[1] + bb[3]) / 2 - ((lines0 - 1) * 13) / 2 : below ? bb[3] + (ov.badge?.[p.id] ? 30 : 18) : bb[1] - 8 - (lines0 - 1) * 13;
          const anchor = side ? (left ? 'end' : 'start') : 'middle';
          const lines = [String(p.props.ref), def.valueLabel?.(p.props) ?? '', ...(ov.partLabels?.[p.id] ?? [])].filter(Boolean);
          return (
            <g key={p.id} opacity={ov.highlight && !ov.highlight.includes(p.id) ? 0.3 : 1}>
              {ov.highlight?.includes(p.id) && <rect x={bb[0] - 5} y={bb[1] - 5} width={bb[2] - bb[0] + 10} height={bb[3] - bb[1] + 10} rx="8" fill="var(--amp)" fillOpacity=".12" stroke="var(--amp)" strokeWidth="2" />}
              {s && <rect x={bb[0] - 3} y={bb[1] - 3} width={bb[2] - bb[0] + 6} height={bb[3] - bb[1] + 6} rx="6" fill="var(--accent-soft)" stroke="var(--accent)" strokeDasharray="4 3" />}
              <g transform={`translate(${p.x * G} ${p.y * G}) rotate(${p.rot * 90})`} style={{ color: s ? 'var(--accent)' : 'var(--ink)' }}>{def.symbol(p.props, stt)}
                {flowOf(p, ov)}</g>
              {ov.polarity && def.terminals.length === 2 && !['sw', 'scope', 'vm', 'am', 'om'].includes(p.kind) && (() => { const [ta, tb] = absTerminals(p, terminalsOf); const dx = Math.sign(tb.x - ta.x), dy = Math.sign(tb.y - ta.y), nx = dy ? 9 : 0, ny = dx ? -9 : 0;
                return <g fontSize="12" fontWeight="700" fill="var(--volt)" style={{ pointerEvents: 'none' }}><text x={ta.x * G + dx * 13 + nx} y={ta.y * G + dy * 13 + ny + 4} textAnchor="middle">+</text><text x={tb.x * G - dx * 13 + nx} y={tb.y * G - dy * 13 + ny + 4} textAnchor="middle">−</text></g>; })()}
              <text x={lx} y={ly + 4} textAnchor={anchor} fontSize="11" fill="var(--mute)" style={{ pointerEvents: 'none', paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4, strokeLinejoin: 'round' }}>
                {lines.map((t, i) => <tspan key={i} x={lx} dy={i === 0 ? 0 : 13} fill={i === 0 ? 'var(--ink)' : i === 1 ? 'var(--mute)' : 'var(--volt)'} fontFamily={i > 1 ? 'ui-monospace,monospace' : undefined}>{t}</tspan>)}
              </text>
              {ov.badge?.[p.id] && <text x={(bb[0] + bb[2]) / 2} y={bb[3] + 14} textAnchor="middle" fontSize="11" fontWeight="600" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }} fill={ov.badge[p.id].tone === 'ok' ? 'var(--ok)' : ov.badge[p.id].tone === 'warn' ? 'var(--amp)' : 'var(--bad)'}>{ov.badge[p.id].text}</text>}
            </g>
          );
        })}
        {doc.parts.flatMap((p) => absTerminals(p, terminalsOf).map((t, i) => {
          const linked = conn.netSize(t) > 1;
          return <circle key={`${p.id}-${i}`} cx={t.x * G} cy={t.y * G} r={linked ? 3.2 : 4.2} fill={linked ? 'var(--accent)' : 'var(--bg)'} stroke={linked ? 'var(--accent)' : 'var(--amp)'} strokeWidth="1.6" />;
        }))}
        {preview.map(([a, b], i) => <line key={i} x1={a.x * G} y1={a.y * G} x2={b.x * G} y2={b.y * G} stroke="var(--accent)" strokeWidth="2" strokeDasharray="5 4" />)}
        {placing && cursor && <g transform={`translate(${cursor.x * G} ${cursor.y * G})`} opacity=".55" style={{ color: 'var(--accent)' }}>{DEF.get(placing)!.symbol(DEF.get(placing)!.defaults)}</g>}
        {box && <rect x={Math.min(box.a.x, box.b.x)} y={Math.min(box.a.y, box.b.y)} width={Math.abs(box.b.x - box.a.x)} height={Math.abs(box.b.y - box.a.y)} fill="var(--accent-soft)" stroke="var(--accent)" strokeDasharray="4 3" />}
      </g>
    </svg>
  );
}

/** Encuadra el circuito en el lienzo (deja espacio para las etiquetas y para el panel de resultados) */
export function fitView(doc: { parts: Part[] }, w: number, h: number) {
  if (!doc.parts.length) return { x: 120, y: 80, zoom: 1 };
  const bbs = doc.parts.map(partBBox); const x0 = Math.min(...bbs.map((b) => b[0])) - 190, x1 = Math.max(...bbs.map((b) => b[2])) + 190, y0 = Math.min(...bbs.map((b) => b[1])) - 70, y1 = Math.max(...bbs.map((b) => b[3])) + 60;
  const zoom = Math.min(1.5, Math.max(0.4, Math.min(w / (x1 - x0), h / (y1 - y0))));
  return { zoom, x: (w - (x1 - x0) * zoom) / 2 - x0 * zoom, y: (h - (y1 - y0) * zoom) / 2 - y0 * zoom };
}
