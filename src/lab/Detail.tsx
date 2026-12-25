import { SimOk, partResult } from './sim';
import { Part } from './model';
import { fmt } from './eng';

const STATE: Record<string, string> = { on: 'conduce', off: 'en corte', zener: 'ruptura Zener', cut: 'CORTE', active: 'ZONA ACTIVA', sat: 'SATURACIÓN' };
const Row = ({ k, v, tone }: { k: string; v: string; tone?: string }) => <p className="flex justify-between gap-2"><span className="text-mute">{k}</span><span className={`font-mono ${tone ?? ''}`}>{v}</span></p>;
export function PartDetail({ sim, part, k }: { sim: SimOk; part: Part; k: number }) {
  const ref = sim.nl.ref[part.id];
  if (sim.ac) { const c = sim.ac.comps[part.id]; if (!c) return null;
    return <div className="space-y-0.5 border-t border-line pt-2 text-xs"><p className="mb-1 font-semibold text-ink">Resultados · {ref} (fasores, pico)</p>
      <Row k="V" v={`${fmt(c.mag.v, 'V')} ∠${c.phaseDeg.v.toFixed(1)}°`} /><Row k="I" v={`${fmt(c.mag.i, 'A')} ∠${c.phaseDeg.i.toFixed(1)}°`} />
      <Row k="V eficaz" v={fmt(c.mag.v / Math.SQRT2, 'V')} /><Row k="I eficaz" v={fmt(c.mag.i / Math.SQRT2, 'A')} /><Row k="P media" v={fmt(c.S.re, 'W')} /><Row k="Q" v={fmt(c.S.im, 'VAr')} /></div>; }
  const r = partResult(sim, part.id, k); if (!r) return null; const x = sim.dc?.comps[part.id]?.extra;
  const src = ['vdc', 'vac', 'gen', 'idc'].includes(part.kind);
  const lim = part.kind === 'r' ? Math.abs(r.p) / Number(part.props.P) : undefined; const tol = part.kind === 'r' ? Number(part.props.tol) / 100 : 0;
  return (
    <div className="space-y-0.5 border-t border-line pt-2 text-xs"><p className="mb-1 font-semibold text-ink">Resultados · {ref}</p>
      <Row k="Tensión V(a)−V(b)" v={fmt(r.v, 'V')} /><Row k="Corriente (entra por a)" v={fmt(r.i, 'A')} />
      <Row k={src ? (r.p < 0 ? 'Potencia suministrada' : 'Potencia absorbida') : 'Potencia disipada'} v={fmt(Math.abs(r.p), 'W')} />
      {r.state && <Row k="Estado" v={STATE[r.state] ?? r.state} tone="text-amp" />}
      {x && <><Row k="IB" v={fmt(x.IB, 'A')} /><Row k="IC" v={fmt(x.IC, 'A')} /><Row k="IE" v={fmt(x.IE, 'A')} /><Row k="VBE" v={fmt(x.VBE, 'V')} /><Row k="VCE" v={fmt(x.VCE, 'V')} /></>}
      {lim !== undefined && <Row k="Uso de la potencia nominal" v={`${(lim * 100).toFixed(1)} %`} tone={lim > 1 ? 'text-bad' : ''} />}
      {part.kind === 'r' && tol > 0 && <p className="pt-1 text-mute">Con tolerancia ±{(tol * 100).toFixed(0)} %, la corriente real a esta tensión estaría entre {fmt(Math.abs(r.i) / (1 + tol), 'A')} y {fmt(Math.abs(r.i) / (1 - tol), 'A')}.</p>}
    </div>
  );
}
