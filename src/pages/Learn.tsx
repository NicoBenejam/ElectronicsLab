import { useState } from 'react';
import { TOPICS, findLesson } from '../content/topics';
import { LESSONS } from '../content/lessons';
import { formulaById } from '../content/formulas';
import { useProgress, progress } from '../store/progress';
import { Panel, H1 } from '../ui/Bits';
import { RichText, Tex } from '../ui/Math';
import { Quiz } from '../ui/Quiz';
import { Experiment, Visual, hasExperiment, hasVisual } from '../experiments';
import { Lesson } from '../content/types';

export function LearnIndex() {
  const s = useProgress();
  return (
    <div className="mx-auto max-w-5xl">
      <H1 sub="Ocho temas, de la carga eléctrica al transistor. Cada lección acaba con un experimento y una comprobación.">Aprender</H1>
      <div className="grid gap-4 md:grid-cols-2">
        {TOPICS.map((t) => (
          <Panel key={t.n} className="p-5">
            <p className="font-mono text-xs text-accent">TEMA {t.n}</p><h2 className="mt-0.5 font-semibold">{t.title}</h2><p className="mt-1 text-sm text-mute">{t.blurb}</p>
            <ol className="mt-3 space-y-1">{t.lessons.map((l, i) => (
              <li key={l.id}><a href={`#/aprender/${l.id}`} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-panel2">
                <span className={`grid h-5 w-5 place-items-center rounded-full border text-[11px] ${s.lessons[l.id] ? 'border-ok bg-ok/20 text-ok' : 'border-line text-mute'}`}>{s.lessons[l.id] ? '✓' : i + 1}</span>{l.title}</a></li>))}</ol>
          </Panel>))}
      </div>
    </div>
  );
}

const Sec = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
  <Panel className="p-5"><h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-accentSoft font-mono text-xs text-accent">{n}</span>{title}</h2>{children}</Panel>);

function Example({ lesson }: { lesson: Lesson }) {
  const [shown, setShown] = useState(1);
  const { statement, steps } = lesson.example;
  return (<div><p className="mb-3 rounded-md bg-panel2 px-3 py-2"><RichText text={statement} /></p>
    <ol className="space-y-2">{steps.slice(0, shown).map((st, i) => (<li key={i} className="flex gap-3"><span className="font-mono text-mute">{i + 1}.</span><div><RichText text={st.text} />{st.tex && <Tex tex={st.tex} block />}</div></li>))}</ol>
    {shown < steps.length ? <button onClick={() => setShown(shown + 1)} className="mt-3 rounded-md border border-line px-3 py-1.5 hover:border-accent">Siguiente paso ({shown}/{steps.length})</button>
      : <p className="mt-3 text-sm text-ok">Ejemplo completo.</p>}</div>);
}

export function LessonPage({ id }: { id: string }) {
  const s = useProgress();
  const meta = findLesson(id);
  if (!meta) return <p>Lección no encontrada. <a className="text-accent" href="#/aprender">Volver</a></p>;
  const lesson = LESSONS[id];
  const flat = TOPICS.flatMap((t) => t.lessons), idx = flat.findIndex((l) => l.id === id);
  const prev = flat[idx - 1], next = flat[idx + 1];
  return (
    <article className="mx-auto max-w-3xl space-y-4">
      <a href="#/aprender" className="text-sm text-mute hover:text-ink">← Tema {meta.topic.n} · {meta.topic.title}</a>
      <H1 sub={lesson?.summary}>{meta.meta.title}</H1>
      {!lesson ? <Panel className="p-6 text-mute">El contenido de esta lección aún no está disponible.</Panel> : <>
        <Sec n={1} title="Explicación sencilla">{lesson.simple.map((p, i) => <p key={i} className="mb-2 last:mb-0"><RichText text={p} /></p>)}</Sec>
        <Sec n={2} title="Qué ocurre físicamente">{lesson.physics.map((p, i) => <p key={i} className="mb-2 last:mb-0"><RichText text={p} /></p>)}</Sec>
        <Sec n={3} title="Fórmulas, variables y unidades">
          <div className="space-y-4">{lesson.formulas.map((fid) => { const f = formulaById(fid); if (!f) return null; return (
            <div key={fid} className="rounded-md border border-line bg-panel2 p-4"><p className="text-sm text-mute">{f.name}</p><Tex tex={f.tex} block />
              <table className="mt-1 w-full text-sm"><tbody>{f.vars.map((v) => <tr key={v.sym} className="border-t border-line"><td className="w-16 py-1"><Tex tex={v.sym} /></td><td>{v.meaning}</td><td className="text-right font-mono text-volt">{v.unit}</td></tr>)}</tbody></table>
              <p className="mt-2 text-sm text-mute">{f.when}</p></div>); })}</div></Sec>
        <Sec n={4} title="Ejemplo resuelto paso a paso"><Example lesson={lesson} /></Sec>
        {hasVisual(lesson.visual) && <Sec n={5} title="Representación visual"><Visual id={lesson.visual!} /></Sec>}
        {hasExperiment(lesson.experiment) && <Sec n={6} title="Experimenta"><Experiment id={lesson.experiment!} /></Sec>}
        <Sec n={7} title="Comprueba que lo has entendido">
          <Quiz quiz={lesson.check} onAnswer={(ok) => progress.recordAttempt({ id: `lesson-${id}`, kind: 'exercise', topic: lesson.topic, ok, tag: ok ? undefined : lesson.title })} /></Sec>
        <div className="flex justify-end">{s.lessons[id] ? <span className="text-ok">✓ Lección completada</span>
          : <button onClick={() => progress.completeLesson(id, lesson.title)} className="rounded-md bg-accent px-4 py-2 font-medium text-[#06101f]">Marcar como completada</button>}</div></>}
      <nav className="flex justify-between border-t border-line pt-4 text-sm">
        {prev ? <a className="text-mute hover:text-ink" href={`#/aprender/${prev.id}`}>← {prev.title}</a> : <span />}
        {next && <a className="text-mute hover:text-ink" href={`#/aprender/${next.id}`}>{next.title} →</a>}</nav>
    </article>
  );
}
