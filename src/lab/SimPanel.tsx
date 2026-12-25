import { useEffect, useMemo, useRef, useState } from 'react';
import { Doc } from './model';
import { Sim, SimOk, Mode, nSamples, suggestTime } from './sim';
import { Scope, defaultChannels, signalsOf } from './Scope';
import { Phasor } from './Phasor';
import { fmt, parseEng } from './eng';
import { DEF } from './library';
import { DiodeCurve, BjtCurves } from './Curves';

export interface SimCtl { sim: Sim | null; mode: Mode; setMode: (m: Mode) => void; run: () => void; k: number; setK: (k: number) => void; playing: boolean; setPlaying: (p: boolean) => void; speed: number; setSpeed: (s: number) => void; tStop: string; setTStop: (s: string) => void; stale: boolean }
export const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'dc', label: 'CC · punto de operación', hint: 'Régimen permanente: condensadores abiertos, inductores en cortocircuito.' },
  { id: 'tran', label: 'Transitorio', hint: 'Evolución en el tiempo: carga y descarga, señales variables, osciloscopio.' },
  { id: 'ac', label: 'CA · fasores', hint: 'Régimen permanente sinusoidal con impedancias y fasores (una sola frecuencia).' },
];

/** Controla la reproducción de la animación del transitorio */
export function usePlayback(sim: Sim | null, playing: boolean, setPlaying: (p: boolean) => void, speed: number, k: number, setK: (k: number) => void) {
  const pos = useRef(0); const last = useRef(0);
  useEffect(() => { pos.current = k; }, [k]);
  useEffect(() => {
    if (!playing || !sim || !sim.ok || !sim.tran) return; const n = nSamples(sim); let raf = 0; last.current = performance.now(); if (pos.current >= n - 1) pos.current = 0;
    const loop = (now: number) => { const dt = now - last.current; last.current = now; pos.current += (n / 6000) * dt * speed; if (pos.current >= n - 1) { pos.current = n - 1; setK(n - 1); setPlaying(false); return; } setK(Math.floor(pos.current)); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [playing, sim, speed]);
}

const Seg = ({ on, children, onClick, title }: { on: boolean; children: React.ReactNode; onClick: () => void; title?: string }) => (
  <button onClick={onClick} title={title} aria-pressed={on} className={`px-3 py-1 text-sm transition-colors ${on ? 'bg-accentSoft text-accent' : 'text-mute hover:text-ink'}`}>{children}</button>);

export function SimBar({ c, doc, hasAC, onExplain, explaining }: { c: SimCtl; doc: Doc; hasAC: boolean; onExplain: () => void; explaining: boolean }) {
  const ok = c.sim && c.sim.ok ? (c.sim as SimOk) : null; const tran = ok?.tran;
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line bg-panel px-3 py-2">
      <button onClick={c.run} className="flex items-center gap-2 rounded-md bg-accent px-4 py-1.5 font-semibold tracking-wide text-[#06101f] hover:brightness-110"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>SIMULAR</button>
      <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label="Tipo de análisis">{MODES.map((m) => <Seg key={m.id} on={c.mode === m.id} title={m.hint} onClick={() => c.setMode(m.id)}>{m.label}</Seg>)}</div>
      {c.mode === 'tran' && <label className="flex items-center gap-1.5 text-sm text-mute">Duración
        <input value={c.tStop} onChange={(e) => c.setTStop(e.target.value)} placeholder="auto" onKeyDown={(e) => e.key === 'Enter' && c.run()} className="w-24 rounded-md border border-line bg-panel2 px-2 py-1 font-mono text-ink outline-none focus:border-accent" aria-label="Duración de la simulación en segundos" /><span>s</span></label>}
      {tran && <>
        <button onClick={() => c.setPlaying(!c.playing)} aria-label={c.playing ? 'Pausar' : 'Reproducir'} className="grid h-8 w-8 place-items-center rounded-md border border-line hover:border-accent"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">{c.playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M6 4l14 8-14 8z" />}</svg></button>
        <button onClick={() => { c.setPlaying(false); c.setK(0); }} aria-label="Reiniciar" className="grid h-8 w-8 place-items-center rounded-md border border-line hover:border-accent">⏮</button>
        <input type="range" min={0} max={nSamples(ok!) - 1} value={c.k} onChange={(e) => { c.setPlaying(false); c.setK(+e.target.value); }} className="w-44" aria-label="Instante de la simulación" />
        <span className="w-44 font-mono text-xs text-mute">t = {fmt(tran.t[Math.min(c.k, tran.t.length - 1)], 's')} / {fmt(ok!.tStop!, 's')}</span>
        <label className="flex items-center gap-1.5 text-sm text-mute">Velocidad
          <select value={c.speed} onChange={(e) => c.setSpeed(+e.target.value)} className="rounded-md border border-line bg-panel2 px-1.5 py-1 text-ink">{[0.1, 0.25, 0.5, 1, 2, 5].map((s) => <option key={s} value={s}>{s}×</option>)}</select></label></>}
      <button onClick={onExplain} aria-pressed={explaining} className={`rounded-md border px-3 py-1.5 text-sm font-semibold tracking-wide ${explaining ? 'border-amp bg-amp/15 text-amp' : 'border-line text-ink hover:border-amp hover:text-amp'}`}>EXPLICAR CIRCUITO</button>
      {c.mode === 'ac' && !hasAC && <span className="text-sm text-amp">Añade una fuente AC o un generador para este análisis.</span>}
      {c.stale && <span className="text-sm text-amp">Has editado el circuito: vuelve a pulsar SIMULAR.</span>}
    </div>
  );
}

const Tabs = ({ tab, setTab }: { tab: 'res' | 'curva'; setTab: (t: 'res' | 'curva') => void }) => (
  <div className="mb-2 flex gap-1 text-sm" role="tablist">{([['res', 'Resultados'], ['curva', 'Curva característica y punto Q']] as const).map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-md px-3 py-1 ${tab === id ? 'bg-accentSoft text-accent' : 'text-mute hover:text-ink'}`}>{l}</button>)}</div>);
export function SimDock({ c, doc, selId }: { c: SimCtl; doc: Doc; selId?: string }) {
  const sim = c.sim; const [channels, setChannels] = useState<string[]>([]); const [tab, setTab] = useState<'res' | 'curva'>('res');
  const ok = sim && sim.ok ? (sim as SimOk) : null;
  const sigs = useMemo(() => (ok?.tran ? signalsOf(ok) : []), [ok]);
  useEffect(() => { if (ok?.tran) { const valid = channels.filter((id) => sigs.some((g) => g.id === id)); setChannels(valid.length ? valid : defaultChannels(ok, sigs)); } }, [ok]);
  if (!sim) return <p className="p-4 text-sm text-mute">Pulsa <b className="text-ink">SIMULAR</b> para calcular el circuito. Los resultados (V, I, P, polaridades, estado de diodos y transistores) aparecerán sobre el esquema.</p>;
  const selPart = selId ? doc.parts.find((p) => p.id === selId) : undefined; const semi = selPart && ['d', 'dreal', 'zener', 'led', 'npn', 'pnp'].includes(selPart.kind) && !!(sim as SimOk).dc?.comps[selPart.id];
  if (sim.ok && semi && tab === 'curva') return <div className="h-full overflow-auto p-3"><Tabs tab={tab} setTab={setTab} />{selPart!.kind === 'npn' || selPart!.kind === 'pnp' ? <BjtCurves sim={ok!} part={selPart!} /> : <DiodeCurve sim={ok!} part={selPart!} />}</div>;
  if (!sim.ok) return <div className="m-3 rounded-md border border-bad/60 bg-bad/10 p-3 text-sm" role="alert"><b className="text-bad">No se puede simular: </b>{sim.error}</div>;
  const scopePart = ok!.nl.scopes[0] && doc.parts.find((p) => p.id === ok!.nl.scopes[0].id);
  if (ok!.tran) return <div className="h-full p-3"><Scope sim={ok!} k={c.k} channels={channels} setChannels={setChannels} tdiv={scopePart ? Number(scopePart.props.tdiv) : undefined} vdivs={scopePart ? [Number(scopePart.props.vdiv1), Number(scopePart.props.vdiv2)] : undefined} /></div>;
  if (ok!.ac) return <div className="h-full p-3"><Phasor sim={ok!} doc={doc} selId={selId} /></div>;
  const rows = doc.parts.filter((p) => ok!.dc!.comps[p.id] && !['gnd', 'scope'].includes(p.kind));
  return (
    <div className="h-full overflow-auto p-3">{semi && <Tabs tab={tab} setTab={setTab} />}<table className="w-full text-sm"><thead className="text-left text-xs text-mute"><tr><th>Componente</th><th>Tensión</th><th>Corriente</th><th>Potencia</th><th>Estado</th></tr></thead>
      <tbody className="font-mono">{rows.map((p) => { const r = ok!.dc!.comps[p.id]; const src = ['vdc', 'idc'].includes(p.kind); return (
        <tr key={p.id} className="border-t border-line"><td className="font-sans">{ok!.nl.ref[p.id]} <span className="text-mute">{DEF.get(p.kind)?.name}</span></td><td>{fmt(r.v, 'V')}</td><td>{fmt(r.i, 'A')}</td>
          <td>{fmt(Math.abs(r.p), 'W')} <span className="font-sans text-xs text-mute">{src ? (r.p < 0 ? 'suministra' : 'absorbe') : ''}</span></td><td className="font-sans text-mute">{r.state ?? ''}</td></tr>); })}</tbody></table>
      <p className="mt-2 text-xs text-mute">Convenio: V = V(a) − V(b); I positiva entra por el terminal a. P &gt; 0 en un elemento pasivo = absorbe potencia. Kirchhoff: ΣP absorbida + ΣP suministrada = {fmt(rows.reduce((s, p) => s + ok!.dc!.comps[p.id].p, 0), 'W', 2)} ≈ 0.</p></div>
  );
}
void parseEng; void suggestTime;
