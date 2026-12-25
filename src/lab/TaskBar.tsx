import { useState } from 'react';
import { Task, TaskResult, evaluate } from './tasks';
import { Doc } from './model';
import { RichText } from '../ui/Math';
import { checkNumeric } from '../exercises/check';

export interface TaskOutcome extends TaskResult { answersOk: boolean; passed: boolean }
export function TaskBar({ task, doc, onChecked, locked, extra }: { task: Task; doc: Doc; onChecked: (r: TaskOutcome, attempts: number) => void; locked?: boolean; extra?: React.ReactNode }) {
  const [res, setRes] = useState<TaskOutcome | null>(null); const [hint, setHint] = useState(false); const [att, setAtt] = useState(0); const [ans, setAns] = useState<string[]>((task.answers ?? []).map(() => ''));
  const [notes, setNotes] = useState<string[]>([]); const [open, setOpen] = useState(true);
  const check = () => {
    const r = evaluate(task, doc); let answersOk = true; const nn: string[] = [];
    if (task.answers) { const c = checkNumeric({ statement: '', answers: task.answers, steps: [], hint: '' }, ans); answersOk = c.allOk; c.notes.forEach((n) => nn.push(n.text)); }
    const out = { ...r, answersOk, passed: r.ok && answersOk }; setNotes(nn); setRes(out); setAtt(att + 1); onChecked(out, att + 1);
  };
  return (
    <div className="shrink-0 border-b border-line bg-panel">
      <div className="flex items-start gap-3 px-4 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><span className="rounded bg-accentSoft px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-accent">Enunciado</span><h2 className="truncate font-semibold">{task.title}</h2>
            <button onClick={() => setOpen(!open)} className="text-xs text-mute hover:text-ink" aria-expanded={open}>{open ? 'ocultar' : 'mostrar'}</button></div>
          {open && <>
            <p className="mt-1 text-sm"><RichText text={task.statement} /></p>
            <p className="mt-1 flex flex-wrap gap-1.5 text-xs">{task.conditions.map((c) => <span key={c} className="rounded border border-line px-1.5 py-0.5 text-mute">{c}</span>)}<span className="rounded border border-line px-1.5 py-0.5 text-mute">Componentes: {task.allowed.filter((k) => k !== 'gnd').join(', ')}</span></p>
            {task.answers && <div className="mt-2 flex flex-wrap gap-3">{task.answers.map((a, i) => <label key={i} className="text-xs text-mute">{a.label} [{a.unit}]<input value={ans[i]} onChange={(e) => setAns(ans.map((x, j) => (j === i ? e.target.value : x)))} placeholder="p. ej. 4m" className="ml-1 w-24 rounded border border-line bg-panel2 px-2 py-1 font-mono text-ink outline-none focus:border-accent" aria-label={`Respuesta ${a.label}`} /></label>)}</div>}
            {hint && !res?.passed && <p className="mt-2 rounded-md border border-line bg-panel2 px-3 py-1.5 text-sm text-mute"><b className="text-ink">Pista: </b><RichText text={task.hint} /></p>}
            {res && <ul className="mt-2 space-y-0.5 text-sm" aria-live="polite">{res.items.map((it, i) => <li key={i} className={it.ok ? 'text-ok' : 'text-bad'}>{it.ok ? '✓' : '✗'} <span className="text-ink/90">{it.text}</span></li>)}
              {task.answers && <li className={res.answersOk ? 'text-ok' : 'text-bad'}>{res.answersOk ? '✓' : '✗'} <span className="text-ink/90">{res.answersOk ? 'Tus respuestas numéricas son correctas.' : notes.join(' ') || 'Rellena y revisa tus respuestas numéricas.'}</span></li>}</ul>}
            {res?.passed && <p className="mt-2 rounded-md border border-ok/50 bg-ok/10 px-3 py-2 text-sm"><b>¡Conseguido! {res.score > 0 ? `+${res.score} puntos.` : ''}</b> <RichText text={task.explanation} /></p>}
          </>}
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">{!locked && <button onClick={check} className="rounded-md bg-accent px-4 py-1.5 font-semibold text-[#06101f]">COMPROBAR</button>}
          {!res?.passed && <button onClick={() => setHint(true)} className="rounded-md border border-line px-3 py-1 text-sm text-mute hover:text-ink">Ver pista</button>}{extra}</div>
      </div>
    </div>
  );
}
