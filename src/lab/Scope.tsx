import { useMemo, useState } from 'react';
import { SimOk } from './sim';
import { measure, phaseDiff } from './measure';
import { fmt } from './eng';

const COLORS = ['#7CFC9A', '#f2b04a', '#4fd1d9', '#ff7ab6'];
export interface Signal { id: string; label: string; unit: 'V' | 'A'; t: number[]; y: number[] }
export function signalsOf(s: SimOk): Signal[] {
  const tr = s.tran!; const out: Signal[] = [];
  for (const [n, y] of Object.entries(tr.nodeV)) out.push({ id: `vn:${n}`, label: `V(${n})`, unit: 'V', t: tr.t, y });
  for (const id of Object.keys(tr.comps)) { const ref = s.nl.ref[id]; if (!ref) continue; out.push({ id: `v:${id}`, label: `V_${ref}`, unit: 'V', t: tr.t, y: tr.comps[id].v }, { id: `i:${id}`, label: `I_${ref}`, unit: 'A', t: tr.t, y: tr.comps[id].i }); }
  return out;
}
const nice = (x: number) => { const e = Math.pow(10, Math.floor(Math.log10(x))), m = x / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; };
export function defaultChannels(s: SimOk, sigs: Signal[]): string[] {
  const sc = s.nl.scopes[0]; if (sc) { const c = sc.ch.filter((n): n is string => !!n && n !== '0').map((n) => `vn:${n}`); if (c.length) return c; }
  const src = s.nl.circuit.components.find((e) => e.type === 'V'); const ids: string[] = [];
  if (src) ids.push(`v:${src.id}`);
  const other = s.nl.circuit.components.find((e) => e.type === 'C' || e.type === 'L') ?? s.nl.circuit.components.find((e) => e.type === 'R');
  if (other) ids.push(other.type === 'R' ? `i:${other.id}` : `v:${other.id}`);
  return ids.filter((i) => sigs.some((g) => g.id === i)).slice(0, 2);
}

export function Scope({ sim, k, channels, setChannels, tdiv, vdivs }: { sim: SimOk; k: number; channels: string[]; setChannels: (c: string[]) => void; tdiv?: number; vdivs?: number[] }) {
  const tr = sim.tran!; const sigs = useMemo(() => signalsOf(sim), [sim]);   const [start, setStart] = useState(0);
  const total = tr.t[tr.t.length - 1]; const W = 640, H = 230, gx = 10, gy = 8;
  const picked = channels.map((id) => sigs.find((g) => g.id === id)).filter((g): g is Signal => !!g);
  const ms = picked.map((g) => measure(g.t, g.y)); const ph = picked.length >= 2 ? phaseDiff(picked[0].t, picked[0].y, picked[1].y) : undefined;
  const win = tdiv && tdiv > 0 ? Math.min(10 * tdiv, total) : total - start, t1 = start + win, span = total;
  const tx = (t: number) => ((t - start) / win) * W;
  const polys = picked.map((g, ci) => {
    const lo = Math.min(...g.y), hi = Math.max(...g.y), amp = Math.max(Math.abs(lo), Math.abs(hi), 1e-12), vdiv = vdivs?.[ci] && vdivs[ci] > 0 ? vdivs[ci] : nice((amp * 1.05) / (gy / 2 - 0.4)); const mid = H / 2;
    const stride = Math.max(1, Math.floor(g.t.length / 900)); let d = '';
    for (let i = 0; i < g.t.length; i += stride) { if (g.t[i] < start) continue; if (g.t[i] > t1) break; d += `${d ? 'L' : 'M'}${tx(g.t[i]).toFixed(1)} ${(mid - (g.y[i] / vdiv) * (H / gy)).toFixed(1)}`; }
    return { d, vdiv, g };
  });
  const tdivS = win / gx;
  return (
    <div className="flex h-full min-h-0 gap-3">
      <div className="min-w-0 flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-md border border-line" style={{ background: '#06140c', maxHeight: 230 }} role="img" aria-label="Osciloscopio">
          {Array.from({ length: gx + 1 }, (_, i) => <line key={'x' + i} x1={(i * W) / gx} x2={(i * W) / gx} y1="0" y2={H} stroke="#17402a" strokeWidth={i === gx / 2 ? 1.2 : 0.6} />)}
          {Array.from({ length: gy + 1 }, (_, i) => <line key={'y' + i} y1={(i * H) / gy} y2={(i * H) / gy} x1="0" x2={W} stroke="#17402a" strokeWidth={i === gy / 2 ? 1.2 : 0.6} />)}
          {polys.map((p, i) => <path key={p.g.id} d={p.d} fill="none" stroke={COLORS[i]} strokeWidth="1.6" />)}
          <line x1={tx(tr.t[Math.min(k, tr.t.length - 1)])} x2={tx(tr.t[Math.min(k, tr.t.length - 1)])} y1="0" y2={H} stroke="#fff" strokeOpacity=".5" strokeDasharray="3 3" />
        </svg>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
          <span className="font-mono">{fmt(tdivS, 's')}/div</span>
          {polys.map((p, i) => <span key={p.g.id} className="font-mono" style={{ color: COLORS[i] }}>CH{i + 1} {p.g.label}: {fmt(p.vdiv, p.g.unit)}/div</span>)}
          {total - win > total * 0.001 ? <label className="ml-auto flex items-center gap-2">Inicio <input type="range" min={0} max={Math.max(0, total - win)} step={total / 400} value={start} onChange={(e) => setStart(+e.target.value)} aria-label="Inicio de la ventana temporal" /></label> : null}
        </div>
      </div>
      <div className="w-[300px] shrink-0 overflow-y-auto text-xs">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {channels.map((c, i) => (
            <select key={i} value={c} onChange={(e) => setChannels(channels.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Canal ${i + 1}`} className="rounded border border-line bg-panel2 px-1 py-0.5" style={{ color: COLORS[i] }}>
              {sigs.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>))}
          {channels.length < 4 && <button className="rounded border border-line px-2 text-mute hover:text-ink" onClick={() => setChannels([...channels, sigs[0].id])} aria-label="Añadir canal">+</button>}
          {channels.length > 1 && <button className="rounded border border-line px-2 text-mute hover:text-ink" onClick={() => setChannels(channels.slice(0, -1))} aria-label="Quitar canal">−</button>}
        </div>
        <table className="w-full font-mono"><thead><tr className="text-left text-mute"><th className="font-normal">canal</th><th className="font-normal">Vpp</th><th className="font-normal">media</th><th className="font-normal">RMS</th><th className="font-normal">f</th></tr></thead>
          <tbody>{picked.map((g, i) => (<tr key={g.id} style={{ color: COLORS[i] }}><td>CH{i + 1}</td><td>{fmt(ms[i].vpp, g.unit)}</td><td>{fmt(ms[i].mean, g.unit)}</td><td>{fmt(ms[i].rms, g.unit)}</td><td>{ms[i].freq ? fmt(ms[i].freq!, 'Hz') : '—'}</td></tr>))}</tbody></table>
        <div className="mt-2 space-y-0.5 text-mute">
          {ms[0]?.period && <p>Periodo T = <span className="font-mono text-ink">{fmt(ms[0].period, 's')}</span> · amplitud (pico) = <span className="font-mono text-ink">{fmt(ms[0].vpp / 2, picked[0].unit)}</span></p>}
          {ph !== undefined && <p>Desfase CH2 respecto a CH1: <span className="font-mono text-ink">{ph.toFixed(1)}°</span> {Math.abs(ph) > 1 ? (ph > 0 ? '(CH2 adelanta)' : '(CH2 retrasa)') : '(en fase)'}</p>}
          {!ms[0]?.period && <p>Señal no periódica (transitorio): las medidas usan todo el registro.</p>}
          <p>Para la medida de periodo se usan los últimos ciclos completos (régimen permanente).</p>
        </div>
      </div>
    </div>
  );
}
