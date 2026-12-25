import { useMemo, useState } from 'react';
import { BANK, byId } from '../exercises/bank';
import { LEVELS, TYPE_LABEL, Exercise } from '../exercises/types';
import { makeQ, grade, emptyAns, answered, Ans, Grade } from '../exercises/question';
import { QuestionView } from '../exercises/QuestionView';
import { TOPICS } from '../content/topics';
import { useProgress, progress } from '../store/progress';
import { H1, Panel } from '../ui/Bits';
import { RichText } from '../ui/Math';
import { Lab } from './Lab';
import { taskById } from '../lab/tasks';

const LV: Record<string, string> = { basico: 'Básico', intermedio: 'Intermedio', avanzado: 'Avanzado' };
const lvColor: Record<string, string> = { basico: 'text-ok', intermedio: 'text-amp', avanzado: 'text-bad' };

export function Runner({ ex }: { ex: Exercise }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9)); const q = useMemo(() => makeQ(ex, seed), [ex, seed]);
  const [ans, setAns] = useState<Ans>(() => emptyAns(q)); const [g, setG] = useState<Grade | null>(null); const [att, setAtt] = useState(0); const [hint, setHint] = useState(false); const [solution, setSolution] = useState(false);
  const hintText = ex.type === 'numeric' ? q.num!.hint : ex.type === 'test' ? ex.quiz.hint : undefined;
  const fails = att - (g?.ok ? 1 : 0); const canSolve = !!g && !g.ok && (fails >= 2 || (hint && fails >= 1));
  const reset = (s: number) => { setSeed(s); setG(null); setAtt(0); setHint(false); setSolution(false); };
  const check = () => { const r = grade(q, ans); setG(r); const n = att + 1; setAtt(n);
    if (n === 1) progress.recordAttempt({ id: `ex:${ex.id}`, kind: 'exercise', topic: ex.topic, ok: r.ok, tag: r.tag }); if (r.ok) progress.markExercise(ex.id, ex.title); };
  const revealed = !!g && (g.ok || solution);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <a href="#/ejercicios" className="text-sm text-mute hover:text-ink">← Todos los ejercicios</a>
      <div><p className="font-mono text-xs text-accent">TEMA {ex.topic} · <span className={lvColor[ex.level]}>{LV[ex.level]}</span> · {TYPE_LABEL[ex.type]}</p><h1 className="text-xl font-semibold">{ex.title}</h1></div>
      <Panel className="p-5">
        <QuestionView q={q} ans={ans} setAns={(a) => { setAns(a); if (g && !g.ok) setG(null); }} disabled={!!g?.ok || solution} grade={g} reveal={revealed} showSolution={revealed} />
        {hint && hintText && !g?.ok && <p className="mt-3 rounded-md border border-line bg-panel2 px-3 py-2 text-sm"><b>Pista: </b><RichText text={hintText} /></p>}
        {g && !g.ok && !solution && <p className="mt-3 text-sm text-mute">{ex.type === 'numeric' ? 'Revisa tu planteamiento y vuelve a intentarlo. ' : 'Esa opción no es correcta: prueba con otra. '}{canSolve ? 'Si prefieres, puedes ver la solución.' : 'La solución se desbloquea tras dos intentos fallidos, o tras ver la pista y fallar una vez.'}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {!g?.ok && !solution && <button onClick={check} disabled={!answered(q, ans)} className="rounded-md bg-accent px-4 py-2 font-medium text-[#06101f] disabled:opacity-40">Comprobar</button>}
          {hintText && !hint && !g?.ok && <button onClick={() => setHint(true)} className="rounded-md border border-line px-3 py-2 text-mute hover:text-ink">Ver pista</button>}
          {canSolve && !solution && <button onClick={() => setSolution(true)} className="rounded-md border border-amp/60 px-3 py-2 text-amp">Ver solución paso a paso</button>}
          {(g?.ok || solution) && ex.type === 'numeric' && <button onClick={() => reset(Math.floor(Math.random() * 1e9))} className="rounded-md bg-accent px-4 py-2 font-medium text-[#06101f]">Otro con nuevos valores</button>}
          {(g?.ok || solution) && <NextLink ex={ex} />}
        </div>
      </Panel>
    </div>
  );
}
const NextLink = ({ ex }: { ex: Exercise }) => { const same = BANK.filter((e) => e.topic === ex.topic); const n = same[(same.findIndex((e) => e.id === ex.id) + 1) % same.length]; return <a href={`#/ejercicios/${n.id}`} className="rounded-md border border-line px-3 py-2 hover:border-accent">Siguiente del tema →</a>; };

function BuildRunner({ ex }: { ex: Extract<Exercise, { type: 'build' }> }) {
  const task = taskById(ex.taskId)!;
  return <Lab task={task} extra={<a href="#/ejercicios" className="rounded-md border border-line px-3 py-1 text-center text-sm text-mute hover:text-ink">← Ejercicios</a>} onChecked={(r, n) => { if (n === 1) progress.recordAttempt({ id: `ex:${ex.id}`, kind: 'exercise', topic: ex.topic, ok: r.passed, tag: r.passed ? undefined : ex.tag }); if (r.passed) progress.markExercise(ex.id, ex.title); }} />;
}

export function Exercises({ id }: { id?: string }) {
  const s = useProgress(); const ex = id ? byId(id) : undefined;
  const [topic, setTopic] = useState(id?.startsWith('tema-') ? +id.slice(5) : 0), [level, setLevel] = useState(''), [type, setType] = useState('');
  if (ex) return ex.type === 'build' ? <BuildRunner ex={ex} /> : <Runner ex={ex} />;
  const list = BANK.filter((e) => (!topic || e.topic === topic) && (!level || e.level === level) && (!type || e.type === type)).sort((a, b) => a.topic - b.topic || LEVELS.findIndex((l) => l.id === a.level) - LEVELS.findIndex((l) => l.id === b.level));
  const done = BANK.filter((e) => s.exDone[e.id]).length;
  return (
    <div className="mx-auto max-w-5xl">
      <H1 sub={`${BANK.length} ejercicios en 3 niveles · ${done} resueltos. Los problemas numéricos se generan con valores nuevos cada vez.`}>Ejercicios</H1>
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={topic} onChange={(e) => setTopic(+e.target.value)} aria-label="Tema" className="rounded-md border border-line bg-panel px-3 py-2"><option value={0}>Todos los temas</option>{TOPICS.map((t) => <option key={t.n} value={t.n}>Tema {t.n} · {t.title}</option>)}</select>
        <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Nivel" className="rounded-md border border-line bg-panel px-3 py-2"><option value="">Todos los niveles</option>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo" className="rounded-md border border-line bg-panel px-3 py-2"><option value="">Todos los tipos</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {list.map((e) => <a key={e.id} href={`#/ejercicios/${e.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-panel px-4 py-3 hover:border-accent">
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs ${s.exDone[e.id] ? 'border-ok bg-ok/20 text-ok' : 'border-line text-mute'}`}>{s.exDone[e.id] ? '✓' : e.topic}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{e.title}</span><span className="text-xs text-mute">Tema {e.topic} · <span className={lvColor[e.level]}>{LV[e.level]}</span> · {TYPE_LABEL[e.type]}</span></span></a>)}
        {!list.length && <p className="text-mute">No hay ejercicios con esos filtros.</p>}
      </div>
    </div>
  );
}
