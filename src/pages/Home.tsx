import { useProgress, topicStats } from '../store/progress';
import { TOPICS, lessonIds, allLessonIds, findLesson } from '../content/topics';
import { Panel, H1, Bar } from '../ui/Bits';

export function recommendations(s: ReturnType<typeof useProgress>) {
  const recs: { text: string; href: string }[] = [];
  const next = allLessonIds().find((id) => !s.lessons[id]);
  if (next) { const f = findLesson(next)!; recs.push({ text: Object.keys(s.lessons).length ? `Continúa con «${f.meta.title}»` : `Empieza por «${f.meta.title}»`, href: `#/aprender/${next}` }); }
  const weak = weakTopics(s)[0];
  if (weak) recs.push({ text: `Repasa el Tema ${weak.n} (${Math.round(weak.acc * 100)} % de aciertos)`, href: `#/ejercicios/tema-${weak.n}` });
  if (!s.exams.length && Object.keys(s.lessons).length >= 3) recs.push({ text: 'Haz un examen corto para medir tu nivel', href: '#/examenes' });
  return recs;
}
export function weakTopics(s: ReturnType<typeof useProgress>) {
  return TOPICS.map((t) => ({ n: t.n, title: t.title, ...topicStats(s, t.n, lessonIds(t.n)) }))
    .filter((t) => t.attempts >= 3).map((t) => ({ ...t, acc: t.hit / t.attempts })).filter((t) => t.acc < 0.7).sort((a, b) => a.acc - b.acc);
}

export function Home() {
  const s = useProgress();
  const total = allLessonIds().length, done = Object.keys(s.lessons).length;
  const att = s.attempts, acc = att.length ? att.filter((a) => a.ok).length / att.length : null;
  const recs = recommendations(s), weak = weakTopics(s);
  const mistakes = Object.entries(s.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (
    <div className="mx-auto max-w-5xl">
      <H1 sub="Aprende electrónica construyendo, simulando y resolviendo circuitos.">Bienvenido al laboratorio</H1>
      <div className="grid gap-4 md:grid-cols-3">
        <Panel className="p-5 md:col-span-2">
          <div className="flex items-end justify-between"><h2 className="font-semibold">Progreso general</h2><span className="font-mono text-2xl">{Math.round((done / total) * 100)} %</span></div>
          <Bar value={done / total} className="mt-3" />
          <p className="mt-2 text-sm text-mute">{done} de {total} lecciones · {att.length} ejercicios · {Object.keys(s.challenges).length} retos · {s.exams.length} exámenes</p>
          <div className="mt-5 space-y-3">
            {TOPICS.map((t) => { const st = topicStats(s, t.n, lessonIds(t.n)); return (
              <a key={t.n} href="#/aprender" className="block rounded-md p-1 hover:bg-panel2">
                <div className="flex justify-between text-sm"><span>Tema {t.n} · {t.title}</span><span className="font-mono text-mute">{st.lessonsDone}/{st.lessonsTotal}</span></div>
                <Bar value={st.lessonsDone / st.lessonsTotal} className="mt-1" /></a>); })}
          </div>
        </Panel>
        <div className="space-y-4">
          <Panel className="p-5"><h2 className="font-semibold">Recomendaciones</h2>
            <ul className="mt-2 space-y-2">{recs.length ? recs.map((r, i) => <li key={i}><a className="text-accent hover:underline" href={r.href}>{r.text}</a></li>) : <li className="text-mute">Vas al día. Prueba un reto o un examen.</li>}</ul></Panel>
          <Panel className="p-5"><h2 className="font-semibold">Puntos débiles</h2>
            {weak.length || mistakes.length ? <ul className="mt-2 space-y-1 text-sm">
              {weak.map((w) => <li key={w.n}>Tema {w.n}: <span className="font-mono text-bad">{Math.round(w.acc * 100)} %</span> de aciertos</li>)}
              {mistakes.map(([k, v]) => <li key={k} className="text-mute">Error frecuente: {k} <span className="font-mono">×{v}</span></li>)}</ul>
              : <p className="mt-2 text-sm text-mute">Aún no hay datos. Resuelve algunos ejercicios y los detectaremos.</p>}</Panel>
          {acc !== null && <Panel className="p-5"><h2 className="font-semibold">Aciertos</h2><p className="mt-1 font-mono text-2xl">{Math.round(acc * 100)} %</p></Panel>}
        </div>
      </div>
      <Panel className="mt-4 p-5"><h2 className="font-semibold">Últimas actividades</h2>
        {s.activity.length ? <ul className="mt-2 divide-y divide-line">{s.activity.slice(0, 6).map((a, i) => (
          <li key={i} className="flex justify-between gap-4 py-2 text-sm"><span>{a.href ? <a className="hover:text-accent" href={a.href}>{a.text}</a> : a.text}</span><time className="shrink-0 text-mute">{new Date(a.ts).toLocaleDateString('es-ES')}</time></li>))}</ul>
          : <p className="mt-2 text-sm text-mute">Todavía no has hecho nada. <a className="text-accent hover:underline" href="#/aprender">Empieza por Aprender</a>.</p>}
      </Panel>
    </div>
  );
}
