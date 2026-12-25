import { useRef } from 'react';
import { useProgress, progress, topicStats } from '../store/progress';
import { TOPICS, lessonIds, allLessonIds } from '../content/topics';
import { BANK } from '../exercises/bank';
import { CHALLENGES } from '../lab/tasks';
import { Panel, H1, Bar } from '../ui/Bits';
import { weakTopics, recommendations } from './Home';

const Stat = ({ k, v, sub }: { k: string; v: string; sub?: string }) => <Panel className="p-4"><p className="text-xs text-mute">{k}</p><p className="font-mono text-2xl">{v}</p>{sub && <p className="text-xs text-mute">{sub}</p>}</Panel>;
export function ProgressPage() {
  const s = useProgress(); const file = useRef<HTMLInputElement>(null);
  const att = s.attempts, acc = att.length ? att.filter((a) => a.ok).length / att.length : null;
  const pts = Object.values(s.challenges).reduce((a, c) => a + c.score, 0); const avg = s.exams.length ? s.exams.reduce((a, e) => a + e.grade, 0) / s.exams.length : null;
  const mistakes = Object.entries(s.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 8); const weak = weakTopics(s), recs = recommendations(s);
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([progress.exportJSON()], { type: 'application/json' })); a.download = `electronics-lab-progreso-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
  return (
    <div className="mx-auto max-w-5xl space-y-4"><H1 sub="Todo se guarda en este navegador. Puedes exportar una copia de seguridad.">Progreso</H1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat k="Lecciones" v={`${Object.keys(s.lessons).length}/${allLessonIds().length}`} /><Stat k="Ejercicios resueltos" v={`${Object.keys(s.exDone).length}/${BANK.length}`} />
        <Stat k="Aciertos (1.er intento)" v={acc === null ? '—' : `${Math.round(acc * 100)} %`} sub={`${att.length} intentos`} /><Stat k="Retos" v={`${Object.keys(s.challenges).length}/${CHALLENGES.length}`} sub={`${pts} puntos`} /><Stat k="Exámenes" v={String(s.exams.length)} sub={avg === null ? undefined : `nota media ${avg.toFixed(1)}`} /></div>
      <Panel className="p-5"><h2 className="mb-3 font-semibold">Por temas</h2><div className="space-y-3">{TOPICS.map((t) => { const st = topicStats(s, t.n, lessonIds(t.n)); const a = st.attempts ? st.hit / st.attempts : null; return (
        <div key={t.n} className="grid items-center gap-2 text-sm md:grid-cols-[1fr_140px_170px]"><span>Tema {t.n} · {t.title}</span>
          <div title="Lecciones"><Bar value={st.lessonsDone / st.lessonsTotal} /><span className="text-xs text-mute">{st.lessonsDone}/{st.lessonsTotal} lecciones</span></div>
          <div title="Aciertos">{a === null ? <span className="text-xs text-mute">sin ejercicios aún</span> : <><Bar value={a} /><span className={`text-xs ${a < 0.6 ? 'text-bad' : 'text-mute'}`}>{Math.round(a * 100)} % de aciertos · {st.attempts} intentos</span></>}</div></div>); })}</div></Panel>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel className="p-5"><h2 className="mb-2 font-semibold">Puntos débiles</h2>{weak.length || mistakes.length ? <><ul className="space-y-1 text-sm">{weak.map((w) => <li key={w.n}><a className="hover:text-accent" href={`#/ejercicios/tema-${w.n}`}>Tema {w.n}: <span className="font-mono text-bad">{Math.round(w.acc * 100)} %</span></a></li>)}</ul>
          {mistakes.length > 0 && <><h3 className="mt-3 text-xs font-semibold uppercase tracking-wider text-mute">Errores frecuentes</h3><ul className="mt-1 space-y-1 text-sm">{mistakes.map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><span className="font-mono text-mute">×{v}</span></li>)}</ul></>}</> : <p className="text-sm text-mute">Aún no hay datos suficientes.</p>}</Panel>
        <Panel className="p-5"><h2 className="mb-2 font-semibold">Recomendaciones de estudio</h2><ul className="space-y-1 text-sm">{recs.length ? recs.map((r, i) => <li key={i}><a className="text-accent hover:underline" href={r.href}>{r.text}</a></li>) : <li className="text-mute">Todo al día.</li>}</ul></Panel></div>
      <Panel className="p-5"><h2 className="mb-2 font-semibold">Historial de exámenes</h2>{s.exams.length ? <table className="w-full text-sm"><thead className="text-left text-xs text-mute"><tr><th>Fecha</th><th>Nota</th><th>Correctas</th><th>Temas</th></tr></thead><tbody className="font-mono">{[...s.exams].reverse().map((e, i) => <tr key={i} className="border-t border-line"><td>{new Date(e.ts).toLocaleDateString('es-ES')}</td><td className={e.grade >= 5 ? 'text-ok' : 'text-bad'}>{e.grade.toFixed(1)}</td><td>{e.correct}/{e.total}</td><td className="font-sans text-mute">{e.topics.join(', ')}</td></tr>)}</tbody></table> : <p className="text-sm text-mute">Todavía no has hecho ningún examen.</p>}</Panel>
      <Panel className="p-5"><h2 className="mb-2 font-semibold">Últimas actividades</h2><ul className="divide-y divide-line text-sm">{s.activity.slice(0, 10).map((a, i) => <li key={i} className="flex justify-between py-1.5"><span>{a.href ? <a className="hover:text-accent" href={a.href}>{a.text}</a> : a.text}</span><time className="text-mute">{new Date(a.ts).toLocaleDateString('es-ES')}</time></li>)}{!s.activity.length && <li className="py-1.5 text-mute">Sin actividad todavía.</li>}</ul></Panel>
      <Panel className="flex flex-wrap items-center gap-3 p-5"><h2 className="mr-auto font-semibold">Datos</h2>
        <button onClick={download} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent">Exportar copia (JSON)</button>
        <button onClick={() => file.current?.click()} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent">Importar copia</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { progress.importJSON(await f.text()); } catch { alert('El archivo no es una copia válida.'); } e.target.value = ''; }} />
        <button onClick={() => confirm('¿Borrar todo tu progreso? No se puede deshacer.') && progress.reset()} className="rounded-md border border-bad/50 px-3 py-1.5 text-sm text-bad hover:bg-bad/10">Borrar progreso</button></Panel>
    </div>
  );
}
