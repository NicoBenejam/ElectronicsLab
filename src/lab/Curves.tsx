import { SimOk } from './sim';
import { Part } from './model';
import { diodeLoadLine, bjtLoadLine, bjtCurve } from './loadlines';
import { fmt } from './eng';

const W = 560, H = 220, M = { l: 52, r: 14, t: 12, b: 28 };
const niceStep = (r: number) => { const e = Math.pow(10, Math.floor(Math.log10(r / 4))), m = r / 4 / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; };
function Axes({ x0, x1, y0, y1, xu, yu, children }: { x0: number; x1: number; y0: number; y1: number; xu: string; yu: string; children: (sx: (v: number) => number, sy: (v: number) => number) => React.ReactNode }) {
  const sx = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r), sy = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b);
  const tx: number[] = [], ty: number[] = []; const dx = niceStep(x1 - x0), dy = niceStep(y1 - y0);
  for (let v = Math.ceil(x0 / dx) * dx; v <= x1 + 1e-12; v += dx) tx.push(v); for (let v = Math.ceil(y0 / dy) * dy; v <= y1 + 1e-12; v += dy) ty.push(v);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[175px] w-auto max-w-full rounded-md border border-line bg-panel" role="img">
      <clipPath id="plot"><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath>
      {tx.map((v) => <g key={'x' + v}><line x1={sx(v)} x2={sx(v)} y1={M.t} y2={H - M.b} stroke="var(--line)" strokeWidth={Math.abs(v) < 1e-12 ? 1.6 : 0.6} /><text x={sx(v)} y={H - 12} fontSize="10" fill="var(--mute)" textAnchor="middle">{Number(v.toPrecision(3))}</text></g>)}
      {ty.map((v) => <g key={'y' + v}><line y1={sy(v)} y2={sy(v)} x1={M.l} x2={W - M.r} stroke="var(--line)" strokeWidth={Math.abs(v) < 1e-12 ? 1.6 : 0.6} /><text x={M.l - 6} y={sy(v) + 3} fontSize="10" fill="var(--mute)" textAnchor="end">{Number((v * 1e3).toPrecision(3))}</text></g>)}
      <text x={W - M.r} y={H - 1} fontSize="10" fill="var(--mute)" textAnchor="end">{xu}</text><text x={4} y={10} fontSize="10" fill="var(--mute)">{yu}</text>
      <g clipPath="url(#plot)">{children(sx, sy)}</g>
    </svg>
  );
}
const path = (pts: [number, number][], sx: (v: number) => number, sy: (v: number) => number) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join('');

export function DiodeCurve({ sim, part }: { sim: SimOk; part: Part }) {
  const r = sim.dc!.comps[part.id]; const L = diodeLoadLine(sim.nl, part.id); const zen = part.kind === 'zener';
  const Vg = part.kind === 'd' ? 0 : Number(part.props.Vg), Rf = part.kind === 'd' ? 0 : Number(part.props.Rf) || 0, Vz = Number(part.props.Vz) || 0;
  const xmax = Math.max(1.5, Vg * 2.2, r.v * 1.3), xmin = zen ? -Math.max(Vz * 1.4, 2) : -1; const ymax = Math.max(Math.abs(L.i0) * 1.2, Math.abs(r.i) * 1.5, 1e-3), ymin = zen ? -ymax * 0.6 : -ymax * 0.1;
  const real = (v: number) => (v < xmin * 0 + (zen ? -Vz : -1e9) ? (v + Vz) / (Number(part.props.rz) || 1e-6) : v <= Vg ? 0 : Rf > 0 ? (v - Vg) / Rf : ymax * 1.2);
  const curve = (g: number, rf: number, zv: number): [number, number][] => [[xmin, zv ? -ymax : 0], ...(zv ? ([[-zv, -ymax * 1.2], [-zv, 0]] as [number, number][]) : []), [g, 0], rf > 0 ? [g + (ymax * 1.2) * rf, ymax * 1.2] : [g, ymax * 1.2]];
  void real;
  return (
    <div className="space-y-2">
      <Axes x0={xmin} x1={xmax} y0={ymin} y1={ymax} xu="V_D (V)" yu="I_D (mA)">{(sx, sy) => (<>
        <path d={path(curve(0, 0, 0), sx, sy)} fill="none" stroke="var(--mute)" strokeDasharray="5 4" strokeWidth="1.8" />
        <path d={path(curve(Vg, Rf, zen ? Vz : 0), sx, sy)} fill="none" stroke="var(--accent)" strokeWidth="2.4" />
        <path d={path([[xmin, L.i0 + L.slope * xmin], [xmax, L.i0 + L.slope * xmax]], sx, sy)} fill="none" stroke="var(--amp)" strokeWidth="1.6" />
        <circle cx={sx(r.v)} cy={sy(r.i)} r="5.5" fill="var(--bad)" stroke="var(--bg)" strokeWidth="2" /><text x={sx(r.v) + 9} y={sy(r.i) - 7} fontSize="11" fontWeight="700" fill="var(--bad)">Q</text></>)}</Axes>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute"><span><i className="mr-1 inline-block h-0.5 w-5 bg-mute align-middle" />modelo ideal</span><span><i className="mr-1 inline-block h-0.5 w-5 bg-accent align-middle" />modelo real (Vγ = {fmt(Vg, 'V')}{Rf > 0 ? `, Rf = ${fmt(Rf, 'Ω')}` : ''})</span><span><i className="mr-1 inline-block h-0.5 w-5 bg-amp align-middle" />recta de carga del circuito</span></p>
      <p className="text-sm">Punto de trabajo <b className="text-bad">Q</b>: V<sub>D</sub> = <span className="font-mono">{fmt(r.v, 'V')}</span>, I<sub>D</sub> = <span className="font-mono">{fmt(r.i, 'A')}</span> — {r.state === 'on' ? 'el diodo conduce: Q está donde la recta de carga corta la rama directa.' : r.state === 'zener' ? 'ruptura Zener: la tensión queda fijada en −Vz.' : 'el diodo está en corte: Q está sobre el eje, con corriente ≈ 0.'}</p>
    </div>
  );
}

export function BjtCurves({ sim, part }: { sim: SimOk; part: Part }) {
  const r = sim.dc!.comps[part.id]; const x = r.extra!; const m = { beta: Number(part.props.beta), Vcesat: Number(part.props.Vcesat), Vbe: Number(part.props.Vbe) };
  const L = bjtLoadLine(sim.nl, part.id, x.IB); const voc = L.slope < 0 ? -L.i0 / L.slope : Math.max(5, x.VCE * 2); const xmax = Math.max(voc * 1.08, x.VCE * 1.3, 1);
  const IBs = x.IB > 0 ? [0.25, 0.5, 1, 1.5, 2].map((f) => f * x.IB) : [10e-6, 20e-6, 30e-6, 40e-6, 50e-6];
  const ymax = Math.max(Math.abs(L.i0) * 1.15, m.beta * Math.max(...IBs) * 0.7, 1e-3);
  const zone = r.state === 'sat' ? 'SATURACIÓN' : r.state === 'active' ? 'ZONA ACTIVA' : 'CORTE';
  return (
    <div className="space-y-2">
      <Axes x0={0} x1={xmax} y0={0} y1={ymax} xu="V_CE (V)" yu="I_C (mA)">{(sx, sy) => (<>
        <rect x={sx(0)} y={sy(ymax)} width={sx(m.Vcesat) - sx(0)} height={sy(0) - sy(ymax)} fill="var(--amp)" opacity=".14" />
        <rect x={sx(0)} y={sy(ymax * 0.03)} width={sx(xmax) - sx(0)} height={sy(0) - sy(ymax * 0.03)} fill="var(--bad)" opacity=".1" />
        <text x={sx(xmax) - 6} y={sy(0) - 5} fontSize="10" fill="var(--bad)" textAnchor="end">CORTE (I_B = 0)</text><text x={sx(m.Vcesat / 2)} y={sy(ymax) + 14} fontSize="9" fill="var(--amp)" textAnchor="middle">SAT</text><text x={(sx(m.Vcesat) + sx(xmax)) / 2} y={sy(ymax) + 14} fontSize="10" fill="var(--accent)" textAnchor="middle">ZONA ACTIVA</text>
        {IBs.map((ib, i) => { const pts = bjtCurve(m, ib, xmax); return <g key={i}><path d={path(pts, sx, sy)} fill="none" stroke="var(--accent)" strokeWidth={Math.abs(ib - x.IB) < 1e-15 ? 2.6 : 1.3} opacity={Math.abs(ib - x.IB) < 1e-15 ? 1 : 0.65} /><text x={sx(xmax) - 4} y={sy(pts[2][1]) - 3} fontSize="9" fill="var(--accent)" textAnchor="end">{fmt(ib, 'A', 2)}</text></g>; })}
        <path d={path([[0, L.i0], [xmax, L.i0 + L.slope * xmax]], sx, sy)} fill="none" stroke="var(--amp)" strokeWidth="1.8" />
        <circle cx={sx(x.VCE)} cy={sy(x.IC)} r="5.5" fill="var(--bad)" stroke="var(--bg)" strokeWidth="2" /><text x={sx(x.VCE) + 9} y={sy(x.IC) - 7} fontSize="11" fontWeight="700" fill="var(--bad)">Q</text></>)}</Axes>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute"><span><i className="mr-1 inline-block h-0.5 w-5 bg-accent align-middle" />curvas I_C(V_CE) para varias I_B (la gruesa es la de este circuito)</span><span><i className="mr-1 inline-block h-0.5 w-5 bg-amp align-middle" />recta de carga: I_C = (V<sub>th</sub> − V_CE)/R</span></p>
      <p className="text-sm">Punto Q: I<sub>B</sub> = <span className="font-mono">{fmt(x.IB, 'A')}</span>, I<sub>C</sub> = <span className="font-mono">{fmt(x.IC, 'A')}</span>, V<sub>CE</sub> = <span className="font-mono">{fmt(x.VCE, 'V')}</span> → <b className="text-amp">{zone}</b>. {r.state === 'active' ? 'I_C = β·I_B (con β = ' + m.beta + ').' : r.state === 'sat' ? 'V_CE = V_CEsat y I_C < β·I_B: el transistor está saturado, la recta de carga fija I_C.' : 'I_B = 0 ⇒ I_C = 0, V_CE = V_th.'}</p>
    </div>
  );
}
