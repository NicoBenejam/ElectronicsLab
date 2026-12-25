import { SimOk } from './sim';
import { Doc } from './model';
import { fmt } from './eng';
import { polar } from '../engine';
const ang = (x: number) => { const r = Math.round(x * 10) / 10; return (Object.is(r, -0) || r === 0 ? 0 : r).toFixed(1); };

export function Phasor({ sim, doc, selId }: { sim: SimOk; doc: Doc; selId?: string }) {
  const ac = sim.ac!; const ids = doc.parts.filter((p) => ac.comps[p.id] && !['gnd', 'scope'].includes(p.kind)).map((p) => p.id);
  const id = selId && ac.comps[selId] ? selId : ids.find((i) => doc.parts.find((p) => p.id === i)?.kind === 'vac' || doc.parts.find((p) => p.id === i)?.kind === 'gen') ?? ids[0]; if (!id) return null;
  const part = doc.parts.find((p) => p.id === id)!, c = ac.comps[id], src = ['vac', 'gen', 'vdc', 'idc'].includes(part.kind);
  const iph = src ? c.phaseDeg.i + 180 : c.phaseDeg.i; const Vm = c.mag.v, Im = c.mag.i; // fuente: corriente entregada = −i
  const phi = ((c.phaseDeg.v - iph + 540) % 360) - 180; const Z = Im > 1e-15 ? { m: Vm / Im, a: phi } : null;
  const S0 = { P: 0.5 * Vm * Im * Math.cos((phi * Math.PI) / 180), Q: 0.5 * Vm * Im * Math.sin((phi * Math.PI) / 180) }; const S = { P: S0.P, Q: Math.abs(S0.Q) < 1e-6 * Math.hypot(S0.P, S0.Q) ? 0 : S0.Q }; const Sm = Math.hypot(S.P, S.Q);
  const R = 84, arrow = (deg: number, len: number) => { const p = polar(len, -deg); return { x: p.re, y: p.im }; };
  const v = arrow(c.phaseDeg.v, R), i = arrow(iph, R * 0.85);
  const Ar = ({ p, col, label }: { p: { x: number; y: number }; col: string; label: string }) => { const a = Math.atan2(p.y, p.x), h = 9; return (
    <g stroke={col} fill={col}><line x1="0" y1="0" x2={p.x} y2={p.y} strokeWidth="2.4" /><path d={`M${p.x} ${p.y}L${p.x - h * Math.cos(a - 0.4)} ${p.y - h * Math.sin(a - 0.4)}L${p.x - h * Math.cos(a + 0.4)} ${p.y - h * Math.sin(a + 0.4)}Z`} stroke="none" /><text x={p.x * 1.12} y={p.y * 1.12 + 4} fontSize="12" stroke="none" textAnchor="middle">{label}</text></g>); };
  const sel = (id2: string) => ids.length > 1 ? null : id2; void sel;
  return (
    <div className="flex h-full min-h-0 gap-4">
      <svg viewBox="-110 -110 220 220" className="h-full max-h-[230px] shrink-0" role="img" aria-label="Diagrama fasorial">
        <circle r={R} fill="none" stroke="var(--line)" /><circle r={R / 2} fill="none" stroke="var(--line)" strokeDasharray="3 4" /><path d={`M${-R - 8} 0H${R + 8}M0 ${-R - 8}V${R + 8}`} stroke="var(--line)" />
        <Ar p={v} col="var(--volt)" label="V" /><Ar p={i} col="var(--amp)" label="I" />
      </svg>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <p className="text-xs tracking-wide text-mute">Fasores de {sim.nl.ref[id]}{src ? ' (corriente entregada)' : ''} · ω = {fmt(ac.omega, 'rad/s')} · f = {fmt(sim.freq!, 'Hz')}</p>
        <p><span className="text-volt">V</span> = <span className="font-mono">{fmt(Vm, 'V')} ∠{ang(c.phaseDeg.v)}°</span> <span className="text-mute">(pico) · {fmt(Vm / Math.SQRT2, 'V')} eficaz</span></p>
        <p><span className="text-amp">I</span> = <span className="font-mono">{fmt(Im, 'A')} ∠{ang(iph > 180 ? iph - 360 : iph)}°</span> <span className="text-mute">(pico) · {fmt(Im / Math.SQRT2, 'A')} eficaz</span></p>
        {Z && <p>Z = V/I = <span className="font-mono">{fmt(Z.m, 'Ω')} ∠{ang(Z.a)}°</span> <span className="text-mute">→ R = {fmt(Z.m * Math.cos((Z.a * Math.PI) / 180), 'Ω')}, X = {fmt(Z.m * Math.sin((Z.a * Math.PI) / 180), 'Ω')}</span></p>}
        <p>Desfase φ = φ<sub>V</sub> − φ<sub>I</sub> = <span className="font-mono">{ang(phi)}°</span> <span className="text-mute">{Math.abs(phi) < 0.5 ? '(circuito resistivo / resonancia)' : phi > 0 ? '(la tensión adelanta: inductivo)' : '(la corriente adelanta: capacitivo)'}</span></p>
        <p>P = <span className="font-mono">{fmt(S.P, 'W')}</span> · Q = <span className="font-mono">{fmt(S.Q, 'VAr')}</span> · |S| = <span className="font-mono">{fmt(Sm, 'VA')}</span> · cos φ = <span className="font-mono">{Sm > 0 ? (S.P / Sm).toFixed(3) : '—'}</span></p>
        <div className="flex flex-wrap gap-1 pt-1">{ids.map((i2) => <span key={i2} className={`rounded border px-1.5 text-xs ${i2 === id ? 'border-accent text-accent' : 'border-line text-mute'}`}>{sim.nl.ref[i2]}</span>)}</div>
        <p className="text-xs text-mute">Selecciona un componente en el lienzo para ver sus fasores.</p>
      </div>
    </div>
  );
}
