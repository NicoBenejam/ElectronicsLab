import { Doc } from './model';
import { G } from './model';
import { DEF } from './library';
import { partBBox } from './Canvas';
/** Dibujo de sólo lectura de un circuito (enunciados de problemas) */
export function StaticCircuit({ doc, className = '' }: { doc: Doc; className?: string }) {
  const bbs = doc.parts.map(partBBox); const x0 = Math.min(...bbs.map((b) => b[0])) - 60, x1 = Math.max(...bbs.map((b) => b[2])) + 60, y0 = Math.min(...bbs.map((b) => b[1])) - 36, y1 = Math.max(...bbs.map((b) => b[3])) + 30;
  const ctr = { x: doc.parts.reduce((a, p) => a + p.x, 0) / doc.parts.length, y: doc.parts.reduce((a, p) => a + p.y, 0) / doc.parts.length };
  return (
    <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className={`max-h-56 w-full ${className}`} role="img" aria-label="Esquema del circuito" style={{ color: 'var(--ink)' }}>
      {doc.wires.map((w) => <line key={w.id} x1={w.a.x * G} y1={w.a.y * G} x2={w.b.x * G} y2={w.b.y * G} stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />)}
      {doc.parts.map((p, i) => { const def = DEF.get(p.kind)!, bb = bbs[i], side = p.rot % 2 === 1 || p.kind === 'npn' || p.kind === 'pnp', left = side && p.x < ctr.x;
        return (<g key={p.id}><g transform={`translate(${p.x * G} ${p.y * G}) rotate(${p.rot * 90})`}>{def.symbol(p.props)}</g>
          <text x={side ? (left ? bb[0] - 6 : bb[2] + 6) : (bb[0] + bb[2]) / 2} y={side ? (bb[1] + bb[3]) / 2 - 2 : p.y > ctr.y ? bb[3] + 14 : bb[1] - 18} textAnchor={side ? (left ? 'end' : 'start') : 'middle'} fontSize="12" fill="var(--mute)">
            <tspan x={side ? (left ? bb[0] - 6 : bb[2] + 6) : (bb[0] + bb[2]) / 2} fill="var(--ink)">{String(p.props.ref)}</tspan><tspan x={side ? (left ? bb[0] - 6 : bb[2] + 6) : (bb[0] + bb[2]) / 2} dy="13">{def.valueLabel?.(p.props) ?? ''}</tspan></text></g>); })}
      {doc.parts.filter((p) => p.kind === 'gnd').length === 0 ? null : null}
    </svg>
  );
}
