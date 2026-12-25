import { useMemo, useState } from 'react';
import { Circuit, solveDC, solveTransient, solveAC, abs, argDeg } from '../engine';
import { fmt } from '../lab/eng';
import { EXAMPLES } from '../lab/examples';
import { lab } from '../lab/store';
import { registerExperiment } from './index';

/* ---------- utilidades de interfaz ---------- */
function Slider({ label, unit, min, max, value, set, log = true }: { label: string; unit: string; min: number; max: number; value: number; set: (v: number) => void; log?: boolean }) {
  const toPos = (v: number) => (log ? (Math.log10(v) - Math.log10(min)) / (Math.log10(max) - Math.log10(min)) : (v - min) / (max - min));
  const fromPos = (p: number) => (log ? Math.pow(10, Math.log10(min) + p * (Math.log10(max) - Math.log10(min))) : min + p * (max - min));
  const snap = (v: number) => { const e = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Number((Math.round(v / e) * e).toPrecision(3)); };
  return (<label className="block"><span className="flex justify-between text-sm"><span className="text-mute">{label}</span><span className="font-mono text-ink">{fmt(value, unit)}</span></span>
    <input type="range" min={0} max={1000} value={Math.round(toPos(value) * 1000)} onChange={(e) => set(log ? snap(fromPos(+e.target.value / 1000)) : Number(fromPos(+e.target.value / 1000).toPrecision(3)))} className="mt-1 w-full" aria-label={label} /></label>);
}
interface Serie { pts: [number, number][]; color: string; label: string; dash?: boolean }
export function Chart({ series, xu, yu, xfmt, yfmt, vlines = [], h = 190, y0, y1 }: { series: Serie[]; xu: string; yu: string; xfmt: (v: number) => string; yfmt: (v: number) => string; vlines?: { x: number; label: string }[]; h?: number; y0?: number; y1?: number }) {
  const W = 520, m = { l: 58, r: 10, t: 10, b: 24 };
  const xs = series.flatMap((s) => s.pts.map((p) => p[0])), ys = series.flatMap((s) => s.pts.map((p) => p[1]));
  const xmin = Math.min(...xs), xmax = Math.max(...xs); let ymin = y0 ?? Math.min(0, ...ys), ymax = y1 ?? Math.max(...ys); if (ymax - ymin < 1e-15) ymax = ymin + 1; const pad = (ymax - ymin) * 0.06; if (y1 === undefined) ymax += pad; if (y0 === undefined && ymin < 0) ymin -= pad;
  const sx = (v: number) => m.l + ((v - xmin) / (xmax - xmin || 1)) * (W - m.l - m.r), sy = (v: number) => h - m.b - ((v - ymin) / (ymax - ymin)) * (h - m.t - m.b);
  return (<svg viewBox={`0 0 ${W} ${h}`} className="w-full rounded-md border border-line bg-panel" role="img">
    {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={m.l} x2={W - m.r} y1={sy(ymin + f * (ymax - ymin))} y2={sy(ymin + f * (ymax - ymin))} stroke="var(--line)" strokeWidth=".6" /><text x={m.l - 5} y={sy(ymin + f * (ymax - ymin)) + 3} fontSize="9.5" fill="var(--mute)" textAnchor="end">{yfmt(ymin + f * (ymax - ymin))}</text><text x={sx(xmin + f * (xmax - xmin))} y={h - 8} fontSize="9.5" fill="var(--mute)" textAnchor="middle">{xfmt(xmin + f * (xmax - xmin))}</text></g>)}
    {ymin < 0 && <line x1={m.l} x2={W - m.r} y1={sy(0)} y2={sy(0)} stroke="var(--mute)" strokeWidth="1" />}
    {vlines.map((v) => <g key={v.label}><line x1={sx(v.x)} x2={sx(v.x)} y1={m.t} y2={h - m.b} stroke="var(--mute)" strokeDasharray="3 3" /><text x={sx(v.x) + 3} y={m.t + 9} fontSize="9.5" fill="var(--mute)">{v.label}</text></g>)}
    {series.map((s) => <path key={s.label} d={s.pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join('')} fill="none" stroke={s.color} strokeWidth="2.2" strokeDasharray={s.dash ? '5 4' : undefined} />)}
    <text x={W - m.r} y={m.t + 9} fontSize="10" fill="var(--mute)" textAnchor="end">{yu} vs {xu}</text></svg>);
}
const Legend = ({ items }: { items: [string, string][] }) => <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-mute">{items.map(([c, l]) => <span key={l}><i className="mr-1 inline-block h-0.5 w-5 align-middle" style={{ background: c }} />{l}</span>)}</p>;
const Read = ({ k, v, tone }: { k: string; v: string; tone?: string }) => <div className="rounded-md border border-line bg-panel2 px-3 py-2"><p className="text-xs text-mute">{k}</p><p className={`font-mono text-lg ${tone ?? ''}`}>{v}</p></div>;
const Box = ({ children }: { children: React.ReactNode }) => <div className="grid gap-5 md:grid-cols-[260px_1fr]">{children}</div>;
const R = (id: string, a: string, b: string, R: number) => ({ id, type: 'R' as const, n: [a, b], p: { R } });
const V = (id: string, a: string, b: string, V: number) => ({ id, type: 'V' as const, n: [a, b], p: { kind: 'dc', V } });

/* ---------- Ley de Ohm ---------- */
function OhmExp() {
  const [v, setV] = useState(12), [r, setR] = useState(1000);
  const res = solveDC({ components: [V('V', 'a', '0', v), R('R', 'a', '0', r)] }).comps.R; const I = res.i, P = res.p;
  const curve = useMemo(() => Array.from({ length: 60 }, (_, k) => { const rr = 100 * Math.pow(100, k / 59); return [rr, v / rr] as [number, number]; }), [v]);
  return (<Box><div className="space-y-4"><Slider label="Tensión V" unit="V" min={1} max={24} value={v} set={setV} log={false} /><Slider label="Resistencia R" unit="Ω" min={10} max={100000} value={r} set={setR} />
    <div className="grid grid-cols-2 gap-2"><Read k="Intensidad I = V/R" v={fmt(I, 'A')} tone="text-amp" /><Read k="Potencia P = V·I" v={fmt(P, 'W')} /></div></div>
    <div><svg viewBox="0 0 300 110" className="mb-3 w-full max-w-md" role="img" aria-label="Circuito"><path d="M30 20H270V90H30Z" fill="none" stroke="var(--ink)" strokeWidth="2" /><path d="M30 20H270" stroke="var(--amp)" strokeWidth="3" strokeDasharray="1 11" strokeLinecap="round" style={{ animation: `flow ${Math.max(0.3, 2.4 - Math.log10(1 + I * 1000))}s linear infinite` }} />
      <rect x="125" y="12" width="50" height="16" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2" /><text x="150" y="42" fontSize="11" fill="var(--mute)" textAnchor="middle">R = {fmt(r, 'Ω')}</text><rect x="20" y="42" width="20" height="26" fill="var(--bg)" stroke="none" /><path d="M24 48H36M28 56H32" stroke="var(--ink)" strokeWidth="2.5" /><text x="46" y="60" fontSize="11" fill="var(--volt)">{v} V</text><text x="150" y="82" fontSize="12" fill="var(--amp)" textAnchor="middle">I = {fmt(I, 'A')}</text></svg>
      <Chart series={[{ pts: curve, color: 'var(--amp)', label: 'I' }]} xu="R (Ω)" yu="I (A)" xfmt={(x) => fmt(x, 'Ω', 2)} yfmt={(y) => fmt(y, 'A', 2)} /><p className="mt-1 text-xs text-mute">Con V constante, I = V/R baja al subir R (hipérbola). Mueve R y observa cómo se desplaza tu punto en la lección.</p></div></Box>);
}
/* ---------- Divisor de tensión ---------- */
function DivExp() {
  const [vin, setVin] = useState(12), [r1, setR1] = useState(1000), [r2, setR2] = useState(2000), [rl, setRl] = useState(1e9);
  const c: Circuit = { components: [V('V', 'a', '0', vin), R('R1', 'a', 'b', r1), R('R2', 'b', '0', r2), ...(rl < 1e8 ? [R('RL', 'b', '0', rl)] : [])] };
  const s = solveDC(c); const out = s.nodeV.b, ideal = (vin * r2) / (r1 + r2);
  return (<Box><div className="space-y-4"><Slider label="V entrada" unit="V" min={1} max={24} value={vin} set={setVin} log={false} /><Slider label="R1" unit="Ω" min={100} max={100000} value={r1} set={setR1} /><Slider label="R2" unit="Ω" min={100} max={100000} value={r2} set={setR2} />
    <Slider label="Carga RL (alta = sin carga)" unit="Ω" min={100} max={1e9} value={rl} set={setRl} /></div>
    <div className="space-y-3"><div className="grid grid-cols-3 gap-2"><Read k="V_out sin carga = R₂/(R₁+R₂)·V_in" v={fmt(ideal, 'V')} /><Read k="V_out real (con RL)" v={fmt(out, 'V')} tone="text-volt" /><Read k="Corriente por R1" v={fmt(s.comps.R1.i, 'A')} tone="text-amp" /></div>
      <p className="text-sm text-mute">{rl < 1e8 ? `La carga RL queda en paralelo con R₂ y hace caer la tensión (${fmt(ideal - out, 'V')} menos). Un divisor sólo es «ideal» si RL ≫ R₂.` : 'Sin carga, V_out sigue exactamente la fórmula del divisor. Añade una carga para ver el efecto de carga.'}</p></div></Box>);
}
/* ---------- RC / RL ---------- */
function Trans({ kind }: { kind: 'rc' | 'rl' }) {
  const [r, setR] = useState(1000), [x, setX] = useState(kind === 'rc' ? 1e-6 : 0.1);
  const vs = 5, tau = kind === 'rc' ? r * x : x / r;
  const data = useMemo(() => { const c: Circuit = { components: [V('V', 'a', '0', vs), R('R', 'a', 'b', r), kind === 'rc' ? { id: 'X', type: 'C', n: ['b', '0'], p: { C: x, v0: 0 } } : { id: 'X', type: 'L', n: ['b', '0'], p: { L: x, i0: 0 } }] };
    const t = solveTransient(c, { tStop: 6 * tau, dt: (6 * tau) / 600 }); return t; }, [r, x, kind]);
  const pts = (arr: number[]) => data.t.map((t, i) => [t, arr[i]] as [number, number]); const X = data.comps.X;
  const k5 = data.t.findIndex((t) => t >= 5 * tau - 1e-12), k1 = data.t.findIndex((t) => t >= tau);
  return (<Box><div className="space-y-4"><Slider label="Resistencia R" unit="Ω" min={100} max={100000} value={r} set={setR} /><Slider label={kind === 'rc' ? 'Capacidad C' : 'Inductancia L'} unit={kind === 'rc' ? 'F' : 'H'} min={kind === 'rc' ? 1e-7 : 0.01} max={kind === 'rc' ? 1e-4 : 1} value={x} set={setX} />
    <div className="grid grid-cols-2 gap-2"><Read k={kind === 'rc' ? 'τ = R·C' : 'τ = L/R'} v={fmt(tau, 's')} tone="text-amp" /><Read k="Permanente a partir de 5τ" v={fmt(5 * tau, 's')} /></div>
    <p className="text-xs text-mute">Fuente de 5 V conectada en t = 0, con {kind === 'rc' ? 'condensador' : 'inductor'} inicialmente descargado.</p></div>
    <div className="space-y-3">{kind === 'rc' ? <>
      <Chart series={[{ pts: pts(X.v), color: 'var(--volt)', label: 'v_C' }]} xu="t" yu="v_C (V)" xfmt={(v) => fmt(v, 's', 2)} yfmt={(v) => v.toFixed(1)} vlines={[{ x: tau, label: 'τ' }, { x: 5 * tau, label: '5τ' }]} y0={0} y1={5.2} />
      <Chart series={[{ pts: pts(X.i), color: 'var(--amp)', label: 'i' }]} xu="t" yu="i (A)" xfmt={(v) => fmt(v, 's', 2)} yfmt={(v) => fmt(v, 'A', 2)} vlines={[{ x: tau, label: 'τ' }, { x: 5 * tau, label: '5τ' }]} h={150} /></> : <>
      <Chart series={[{ pts: pts(X.i), color: 'var(--amp)', label: 'i_L' }]} xu="t" yu="i_L (A)" xfmt={(v) => fmt(v, 's', 2)} yfmt={(v) => fmt(v, 'A', 2)} vlines={[{ x: tau, label: 'τ' }, { x: 5 * tau, label: '5τ' }]} y0={0} />
      <Chart series={[{ pts: pts(X.v), color: 'var(--volt)', label: 'v_L' }]} xu="t" yu="v_L (V)" xfmt={(v) => fmt(v, 's', 2)} yfmt={(v) => v.toFixed(1)} vlines={[{ x: tau, label: 'τ' }, { x: 5 * tau, label: '5τ' }]} h={150} /></>}
      <p className="text-sm text-mute">En t = τ: {kind === 'rc' ? `v_C = ${X.v[k1].toFixed(2)} V (63,2 % de 5 V)` : `i_L = ${fmt(X.i[k1], 'A')} (63,2 % de ${fmt(vs / r, 'A')})`}. En 5τ: {kind === 'rc' ? `${X.v[k5].toFixed(2)} V` : fmt(X.i[k5], 'A')} → <b className="text-ink">régimen permanente</b>. Antes de 5τ es el <b className="text-ink">régimen transitorio</b>.</p></div></Box>);
}
/* ---------- Diodo ---------- */
function DiodeExp() {
  const [vs, setVs] = useState(5), [rr, setRr] = useState(1000), [model, setModel] = useState<'ideal' | 'real'>('real');
  const Vg = model === 'real' ? 0.7 : 0; const c: Circuit = { components: [V('V', 'a', '0', vs), R('R', 'a', 'b', rr), { id: 'D', type: 'D', n: ['b', '0'], p: { Vg, Rf: 0, Rr: 1e9 } }] }; const s = solveDC(c).comps.D;
  const ideal = solveDC({ components: [V('V', 'a', '0', vs), R('R', 'a', 'b', rr), { id: 'D', type: 'D', n: ['b', '0'], p: { Vg: 0, Rf: 0, Rr: 1e9 } }] }).comps.D, real = solveDC({ components: [V('V', 'a', '0', vs), R('R', 'a', 'b', rr), { id: 'D', type: 'D', n: ['b', '0'], p: { Vg: 0.7, Rf: 0, Rr: 1e9 } }] }).comps.D;
  return (<Box><div className="space-y-4"><Slider label="Tensión de la fuente (cambia la polaridad al pasar por 0)" unit="V" min={-10} max={10} value={vs} set={setVs} log={false} /><Slider label="Resistencia" unit="Ω" min={100} max={10000} value={rr} set={setRr} />
    <div className="flex overflow-hidden rounded-md border border-line text-sm" role="group">{(['ideal', 'real'] as const).map((m) => <button key={m} onClick={() => setModel(m)} aria-pressed={model === m} className={`flex-1 px-3 py-1.5 ${model === m ? 'bg-accentSoft text-accent' : 'text-mute'}`}>{m === 'ideal' ? 'Diodo ideal' : 'Diodo real (Vγ = 0,7 V)'}</button>)}</div></div>
    <div className="space-y-3"><div className="grid grid-cols-3 gap-2"><Read k="Estado" v={s.state === 'on' ? 'CONDUCE' : 'CORTE'} tone={s.state === 'on' ? 'text-ok' : 'text-amp'} /><Read k="V_D" v={fmt(s.v, 'V')} /><Read k="I_D" v={fmt(s.i, 'A')} tone="text-amp" /></div>
      <Chart series={[{ pts: [[-10, 0], [0, 0], [0, 10e-3], ], color: 'var(--mute)', label: 'ideal', dash: true }, { pts: [[-10, 0], [0.7, 0], [0.7, 10e-3]], color: 'var(--accent)', label: 'real' }]} xu="V_D (V)" yu="I_D" xfmt={(v) => v.toFixed(0)} yfmt={(v) => fmt(v, 'A', 2)} y0={-1e-3} y1={10e-3} />
      <Legend items={[['var(--mute)', 'modelo ideal (codo en 0 V)'], ['var(--accent)', 'modelo real (codo en 0,7 V)']]} />
      <p className="text-sm text-mute">Con este circuito: ideal → I = {fmt(ideal.i, 'A')}, real → I = {fmt(real.i, 'A')} (el real pierde 0,7 V en el diodo). Con tensión negativa ambos se comportan como circuito abierto.</p></div></Box>);
}
/* ---------- BJT ---------- */
function BjtExp() {
  const [vbb, setVbb] = useState(1.7), [pnp, setPnp] = useState(false), [rb] = useState(100000), rc = 1000, vcc = 5; const sg = pnp ? -1 : 1;
  const c: Circuit = { components: [V('Vcc', 'vcc', '0', sg * vcc), R('Rc', 'vcc', 'c', rc), V('Vbb', 'vb', '0', sg * vbb), R('Rb', 'vb', 'b', rb), { id: 'Q', type: 'Q', n: ['c', 'b', 'e'], p: { pol: pnp ? 'pnp' : 'npn', beta: 100, Vbe: 0.7, Vbesat: 0.8, Vcesat: 0.2 } }, R('G', 'e', '0', 1e-6)] };
  const q = solveDC(c).comps.Q; const x = q.extra!; const curve = Array.from({ length: 41 }, (_, k) => { const b = (k / 40) * 80e-6; const ic = Math.min(100 * b, (vcc - 0.2) / rc); return [b, ic] as [number, number]; });
  const zone = q.state === 'sat' ? 'SATURACIÓN' : q.state === 'active' ? 'ZONA ACTIVA' : 'CORTE';
  return (<Box><div className="space-y-4"><Slider label="Tensión de base V_BB (R_B = 100 kΩ)" unit="V" min={0} max={8} value={vbb} set={setVbb} log={false} />
    <div className="flex overflow-hidden rounded-md border border-line text-sm" role="group">{[false, true].map((p) => <button key={String(p)} onClick={() => setPnp(p)} aria-pressed={pnp === p} className={`flex-1 px-3 py-1.5 ${pnp === p ? 'bg-accentSoft text-accent' : 'text-mute'}`}>{p ? 'PNP' : 'NPN'}</button>)}</div>
    <p className="text-xs text-mute">V_CC = {pnp ? '−' : ''}5 V, R_C = 1 kΩ, β = 100, V_BE = 0,7 V, V_CEsat = 0,2 V. {pnp ? 'En el PNP todas las tensiones y corrientes cambian de signo.' : ''}</p></div>
    <div className="space-y-3"><div className="grid grid-cols-4 gap-2"><Read k="I_B" v={fmt(x.IB, 'A')} /><Read k="I_C" v={fmt(x.IC, 'A')} tone="text-amp" /><Read k="V_CE" v={fmt(x.VCE, 'V')} /><Read k="Zona" v={zone} tone={q.state === 'active' ? 'text-ok' : 'text-amp'} /></div>
      <Chart series={[{ pts: curve, color: 'var(--accent)', label: 'IC(IB)' }]} xu="I_B" yu="I_C" xfmt={(v) => fmt(v, 'A', 2)} yfmt={(v) => fmt(v, 'A', 2)} vlines={[{ x: 48e-6, label: 'I_Bmin sat' }]} />
      <p className="text-sm text-mute">I_C = β·I_B sólo en zona activa. Al llegar a I_Csat = (5−0,2)/1 kΩ = 4,8 mA (I_B ≈ 48 µA) el transistor satura y I_C ya no sigue creciendo. Con I_B = 0 está en corte.</p></div></Box>);
}
/* ---------- RLC en CA ---------- */
function RlcExp() {
  const [R_, setR] = useState(100), [f, setF] = useState(1000); const L = 0.01, C = 1e-6, f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
  const circ = (): Circuit => ({ components: [{ id: 'V', type: 'V', n: ['a', '0'], p: { kind: 'sin', amp: 1, freq: f, phase: 0 } }, R('R', 'a', 'b', R_), { id: 'L', type: 'L', n: ['b', 'c'], p: { L } }, { id: 'C', type: 'C', n: ['c', '0'], p: { C } }] });
  const a = solveAC(circ(), 2 * Math.PI * f); const I = a.comps.R.mag.i; const phi = argDeg({ re: a.comps.V.v.re, im: a.comps.V.v.im }) - a.comps.R.phaseDeg.i; const Z = 1 / I;
  const sweep = useMemo(() => Array.from({ length: 120 }, (_, k) => { const ff = 100 * Math.pow(100, k / 119); const w = 2 * Math.PI * ff; const c: Circuit = { components: [{ id: 'V', type: 'V', n: ['a', '0'], p: { kind: 'sin', amp: 1, freq: ff, phase: 0 } }, R('R', 'a', 'b', R_), { id: 'L', type: 'L', n: ['b', 'c'], p: { L } }, { id: 'C', type: 'C', n: ['c', '0'], p: { C } }] }; return [ff, solveAC(c, w).comps.R.mag.i] as [number, number]; }), [R_]);
  const wrap = ((phi + 540) % 360) - 180;
  return (<Box><div className="space-y-4"><Slider label="Frecuencia f" unit="Hz" min={100} max={10000} value={f} set={setF} /><Slider label="Resistencia R" unit="Ω" min={10} max={1000} value={R_} set={setR} />
    <p className="text-xs text-mute">RLC serie con L = 10 mH, C = 1 µF, fuente de 1 V de pico. f₀ = 1/(2π√LC) = <b className="text-ink">{fmt(f0, 'Hz')}</b>.</p></div>
    <div className="space-y-3"><div className="grid grid-cols-3 gap-2"><Read k="|Z|" v={fmt(Z, 'Ω')} /><Read k="Corriente (pico)" v={fmt(I, 'A')} tone="text-amp" /><Read k="Desfase φ = φ_V − φ_I" v={`${wrap.toFixed(1)}°`} tone={Math.abs(wrap) < 3 ? 'text-ok' : ''} /></div>
      <Chart series={[{ pts: sweep, color: 'var(--amp)', label: 'I' }]} xu="f (Hz)" yu="|I| (A)" xfmt={(v) => fmt(v, '', 2)} yfmt={(v) => fmt(v, 'A', 2)} vlines={[{ x: f0, label: 'f₀' }, { x: f, label: 'f' }]} y0={0} />
      <p className="text-sm text-mute">{Math.abs(wrap) < 3 ? 'Estás en resonancia: las reactancias se anulan, Z = R y la corriente está en fase con la tensión.' : wrap > 0 ? 'Por debajo de f₀ domina el condensador (capacitivo): la corriente adelanta a la tensión.' : 'Por encima de f₀ domina el inductor (inductivo): la corriente se retrasa respecto a la tensión.'}</p></div></Box>);
}
/* ---------- abrir en el laboratorio ---------- */
function OpenLab({ id }: { id: string }) {
  const ex = EXAMPLES.find((e) => e.id === id); if (!ex) return null;
  return (<div className="flex flex-wrap items-center gap-4"><p className="min-w-[220px] flex-1 text-mute"><b className="text-ink">{ex.name}.</b> {ex.note}</p>
    <button onClick={() => { lab.load(ex.doc); sessionStorage.setItem('lab:mode', ex.mode); location.hash = '#/laboratorio'; }} className="rounded-md bg-accent px-4 py-2 font-medium text-[#06101f]">Abrir en el laboratorio</button></div>);
}
export function registerAll() {
  registerExperiment('ohm', () => <OhmExp />); registerExperiment('divisor', () => <DivExp />); registerExperiment('rc', () => <Trans kind="rc" />); registerExperiment('rl', () => <Trans kind="rl" />);
  registerExperiment('diodo', () => <DiodeExp />); registerExperiment('bjt', () => <BjtExp />); registerExperiment('rlc', () => <RlcExp />);
  for (const e of EXAMPLES) registerExperiment('lab:' + e.id, () => <OpenLab id={e.id} />);
}
