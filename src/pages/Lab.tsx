import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, fitView } from '../lab/Canvas';
import { Palette } from '../lab/Palette';
import { Inspector } from '../lab/Inspector';
import { lab, useLab, Tool } from '../lab/store';
import { buildNetlist } from '../lab/netlist';
import { Pt } from '../lab/model';
import { runSim, overlayFor, Sim, Mode, SimOk } from '../lab/sim';
import { SimBar, SimDock, SimCtl, usePlayback } from '../lab/SimPanel';
import { PartDetail } from '../lab/Detail';
import { parseEng } from '../lab/eng';
import { ExplainPanel, useExplain } from '../lab/ExplainPanel';
import { EXAMPLES } from '../lab/examples';
import { Task } from '../lab/tasks';
import { TaskBar, TaskOutcome } from '../lab/TaskBar';
import { emptyDoc } from '../lab/model';

const Btn = ({ children, label, onClick, disabled, active }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; active?: boolean }) => (
  <button onClick={onClick} disabled={disabled} title={label} aria-label={label} aria-pressed={active} className={`grid h-8 min-w-8 place-items-center rounded-md px-2 text-sm transition-colors disabled:opacity-35 ${active ? 'bg-accentSoft text-accent' : 'text-mute hover:bg-panel2 hover:text-ink'}`}>{children}</button>);
const Sep = () => <span className="mx-1 h-5 w-px bg-line" />;
const TOOLS: { id: Tool; label: string; svg: string }[] = [
  { id: 'select', label: 'Seleccionar (S)', svg: 'M5 3l14 8-6 2-2 6z' }, { id: 'wire', label: 'Cable (W)', svg: 'M3 18h8V6h10' }, { id: 'pan', label: 'Desplazar lienzo', svg: 'M8 12V5a1.5 1.5 0 0 1 3 0v6m0-7a1.5 1.5 0 0 1 3 0v7m0-5a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-3-5a1.5 1.5 0 0 1 2.5-1.5L8 14' },
];
export function Lab({ task, onChecked, extra }: { task?: Task; onChecked?: (r: TaskOutcome, attempts: number) => void; extra?: React.ReactNode } = {}) {
  const st = useLab(); const [cur, setCur] = useState<Pt | null>(null);
  useEffect(() => { if (!task) return; const saved = lab.get().doc; lab.load(emptyDoc()); return () => lab.load(saved); }, [task?.id]);
  const nl = useMemo(() => buildNetlist(st.doc), [st.doc]);
  const [mode, setModeRaw] = useState<Mode>(() => { const m = sessionStorage.getItem('lab:mode') as Mode | null; if (m) sessionStorage.removeItem('lab:mode'); return m ?? 'dc'; }); const [sim, setSim] = useState<Sim | null>(null); const [k, setK] = useState(0); const [playing, setPlaying] = useState(false); const [speed, setSpeed] = useState(1);
  const [tStop, setTStop] = useState(''); const [note, setNote] = useState(''); const [insp, setInsp] = useState(false); const [explaining, setExplaining] = useState(false); const [exStep, setExStep] = useState(0);
  const exSteps = useExplain(st.doc, explaining); const [stale, setStale] = useState(false); const simDoc = useRef(st.doc);
  const execute = useCallback((m: Mode, play: boolean) => {
    const s = runSim(lab.get().doc, m, { tStop: parseEng(tStop) || undefined }); simDoc.current = lab.get().doc; setSim(s); setK(0); setStale(false); setPlaying(play && s.ok && !!(s as SimOk).tran);
  }, [tStop]);
  const run = () => execute(mode, true);
  const setMode = (m: Mode) => { setModeRaw(m); setSim(null); setPlaying(false); setStale(false); };
  useEffect(() => { // edición del circuito: CC y CA se recalculan al instante; el transitorio queda marcado como desactualizado
    if (!sim || simDoc.current === st.doc) return;
    if (mode === 'tran') { setStale(true); setPlaying(false); return; }
    const t = setTimeout(() => execute(mode, false), 120); return () => clearTimeout(t);
  }, [st.doc]);
  usePlayback(sim, playing, setPlaying, speed, k, setK);
  const ok = sim && sim.ok ? (sim as SimOk) : null;
  const baseOv = useMemo(() => (ok ? { ...overlayFor(ok, simDoc.current, Math.min(k, (ok.tran?.t.length ?? 1) - 1)), speed } : null), [ok, k, speed]);
  const hl = explaining ? exSteps[Math.min(exStep, exSteps.length - 1)]?.highlight : undefined;
  const overlay = useMemo(() => (hl && hl.length ? { ...(baseOv ?? {}), highlight: hl } : baseOv), [baseOv, hl]);
  const ctl: SimCtl = { sim, mode, setMode, run, k, setK, playing, setPlaying, speed, setSpeed, tStop, setTStop, stale };
  const selPart = st.sel.length === 1 ? st.doc.parts.find((p) => p.id === st.sel[0]) : undefined;
  const fit = () => { const el = document.querySelector('svg.touch-none')?.getBoundingClientRect(); if (el) lab.setView(fitView(lab.get().doc, el.width, Math.max(200, el.height - (sim ? 0 : 215)))); };
  const zoom = (f: number) => lab.setView({ zoom: Math.min(3, Math.max(0.3, st.view.zoom * f)) });
  return (
    <div className="-m-6 flex h-[calc(100%+3rem)] flex-col lg:-m-8 lg:h-[calc(100%+4rem)]">
      {task && <TaskBar key={task.id} task={task} doc={st.doc} onChecked={onChecked ?? (() => {})} extra={extra} />}
      <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-0.5 border-b border-line bg-panel px-2 py-0.5" role="toolbar" aria-label="Herramientas">
        {TOOLS.map((t) => <Btn key={t.id} label={t.label} active={st.tool === t.id} onClick={() => lab.setTool(t.id)}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={t.svg} /></svg></Btn>)}
        <Sep />
        <Btn label="Deshacer (Ctrl+Z)" disabled={!st.canUndo} onClick={() => lab.undo()}>↶</Btn><Btn label="Rehacer (Ctrl+Y)" disabled={!st.canRedo} onClick={() => lab.redo()}>↷</Btn>
        <Sep />
        <Btn label="Girar (R)" disabled={!st.sel.length} onClick={() => lab.rotateSel()}>⟳</Btn><Btn label="Eliminar (Supr)" disabled={!st.sel.length} onClick={() => lab.deleteSel()}>🗑</Btn>
        <Btn label="Copiar" disabled={!st.sel.length} onClick={() => lab.copy()}>⧉</Btn><Btn label="Pegar" onClick={() => lab.paste()}>⎘</Btn>
        <Sep />
        <Btn label="Alejar" onClick={() => zoom(1 / 1.2)}>−</Btn><span className="w-12 text-center font-mono text-xs text-mute">{Math.round(st.view.zoom * 100)}%</span><Btn label="Acercar" onClick={() => zoom(1.2)}>+</Btn>
        <Btn label="Ajustar la vista al circuito" onClick={fit}>⤢</Btn>
        <div className="flex-1" />
        <button onClick={() => setInsp(!insp)} aria-pressed={insp} className="mr-2 rounded-md border border-line px-2 py-1 text-xs text-mute hover:text-ink lg:hidden">Propiedades</button>
        {!task && <select aria-label="Cargar un circuito de ejemplo" value="" onChange={(e) => { const ex = EXAMPLES.find((x) => x.id === e.target.value); if (ex) { lab.load(ex.doc); setModeRaw(ex.mode); setSim(null); setPlaying(false); setNote(ex.note); requestAnimationFrame(fit); } }}
          className="mr-2 max-w-[170px] rounded-md border border-line bg-panel2 px-2 py-1 text-sm text-mute lg:max-w-none"><option value="">Ejemplos…</option>{EXAMPLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
        <Btn label="Vaciar el lienzo" disabled={!st.doc.parts.length && !st.doc.wires.length} onClick={() => confirm('¿Vaciar todo el circuito?') && (lab.clear(), setSim(null))}><span className="text-xs">Vaciar</span></Btn>
      </div>
      <div className="relative flex min-h-0 flex-1">
        <Palette allowed={task?.allowed} />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1"><Canvas overlay={overlay} onHover={setCur} />
            {st.placing && <p className="pointer-events-none absolute left-3 top-3 rounded-md bg-panel/90 px-3 py-1.5 text-sm text-mute">Haz clic en el lienzo para colocar · <kbd>Esc</kbd> para terminar</p>}
            {!task && note && st.doc.parts.length > 0 && <p className="pointer-events-none absolute right-3 top-3 max-w-xs rounded-md bg-panel/90 px-3 py-1.5 text-xs text-mute">{note}</p>}
            {!st.doc.parts.length && !st.placing && <p className="pointer-events-none absolute inset-0 grid place-items-center text-mute"><span className="text-center">Arrastra un componente desde la biblioteca<br /><span className="text-sm">o haz clic en él y luego en el lienzo</span></span></p>}
          </div>
          <SimBar c={ctl} doc={st.doc} hasAC={nl.hasAC} explaining={explaining} onExplain={() => { setExplaining(!explaining); setExStep(0); }} />
          <div className={`shrink-0 overflow-hidden border-t border-line bg-bg ${explaining ? 'h-[300px]' : sim ? 'h-[270px]' : 'h-14'}`}>
            {explaining ? <ExplainPanel steps={exSteps} step={exStep} setStep={setExStep} onClose={() => setExplaining(false)} /> : <SimDock c={ctl} doc={simDoc.current === st.doc || !sim ? st.doc : simDoc.current} selId={st.sel[0]} />}</div>
        </div>
        <div className={`${insp || st.sel.length ? 'flex' : 'hidden'} absolute inset-y-0 right-0 z-20 shadow-2xl lg:static lg:flex lg:shadow-none`}><Inspector netlist={nl} detail={ok && selPart ? <PartDetail sim={ok} part={selPart} k={Math.min(k, (ok.tran?.t.length ?? 1) - 1)} /> : null} /></div>
      </div>
      <div className="flex h-7 shrink-0 items-center gap-4 border-t border-line bg-panel px-3 text-xs text-mute">
        <span className="font-mono">{cur ? `x ${cur.x}  y ${cur.y}` : '—'}</span><span>{st.doc.parts.length} componentes · {st.doc.wires.length} cables</span>
        {nl.warnings.length > 0 && <span className="truncate text-amp" title={nl.warnings.map((w) => w.text).join('\n')}>⚠ {nl.warnings[0].text}{nl.warnings.length > 1 ? ` (+${nl.warnings.length - 1})` : ''}</span>}
      </div>
    </div>
  );
}
