import { QInst, Ans, Grade } from './question';
import { RichText, Tex } from '../ui/Math';
import { StaticCircuit } from '../lab/StaticCircuit';
import { Chart } from '../experiments/Experiments';
import { DEF } from '../lab/library';
import { fmt } from '../lab/eng';

const SymbolBig = ({ kind }: { kind: string }) => { const d = DEF.get(kind)!; return <svg viewBox="-64 -48 128 96" className="h-28 w-44 rounded-md border border-line bg-panel2 p-2" style={{ color: 'var(--ink)' }} role="img" aria-label="Símbolo a identificar"><g>{d.symbol(d.defaults)}</g></svg>; };

export function QuestionView({ q, ans, setAns, disabled, grade, showSolution, reveal = true }: { q: QInst; ans: Ans; setAns: (a: Ans) => void; disabled?: boolean; grade?: Grade | null; showSolution?: boolean; reveal?: boolean }) {
  const ex = q.ex;
  const Choice = ({ options, correct }: { options: string[]; correct?: number }) => (
    <div role="radiogroup" className="mt-3 grid gap-2">{options.map((o, i) => { const done = !!grade && correct !== undefined; const st = done ? (reveal && i === correct ? 'border-ok bg-ok/10' : i === ans ? 'border-bad bg-bad/10' : 'border-line opacity-60') : ans === i ? 'border-accent bg-accentSoft' : 'border-line hover:border-mute';
      return <button key={i} role="radio" aria-checked={ans === i} disabled={disabled} onClick={() => setAns(i)} className={`rounded-md border px-3 py-2 text-left transition-colors ${st}`}><RichText text={o} /></button>; })}</div>);
  return (
    <div>
      {ex.type === 'numeric' && <>
        <p className="leading-relaxed"><RichText text={q.num!.statement} /></p>
        {q.num!.figure && <div className="mt-3 rounded-md border border-line bg-panel2 p-2"><StaticCircuit doc={q.num!.figure} /></div>}
        {q.num!.chart && <div className="mt-3 max-w-xl"><Chart series={q.num!.chart.series.map((s, i) => ({ ...s, label: 's' + i }))} xu={q.num!.chart.xu} yu={q.num!.chart.yu} xfmt={(v) => fmt(v, 's', 2)} yfmt={(v) => String(Number(v.toPrecision(3)))} vlines={q.num!.chart.vlines} /></div>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{q.num!.answers.map((a, i) => { const ok = grade && !grade.notes.some((n) => n.text.includes(a.label) || false) ; void ok;
          return (<label key={i} className="block"><span className="text-sm text-mute">{a.label} <span className="font-mono">[{a.unit}]</span></span>
            <input value={Array.isArray(ans) ? ans[i] ?? '' : ''} disabled={disabled} onChange={(e) => setAns((Array.isArray(ans) ? ans : q.num!.answers.map(() => '')).map((x, j) => (j === i ? e.target.value : x)))} spellCheck={false} placeholder="p. ej. 4.3m, 2k2, 0,5"
              className="mt-1 w-full rounded-md border border-line bg-panel2 px-3 py-2 font-mono outline-none focus:border-accent" aria-label={`Respuesta ${a.label}`} /></label>); })}</div></>}
      {ex.type === 'test' && <><p className="font-medium"><RichText text={ex.quiz.question} /></p><Choice options={ex.quiz.options} correct={ex.quiz.correct} /></>}
      {ex.type === 'identify' && <><p className="mb-3 font-medium">¿Qué componente representa este símbolo?</p><SymbolBig kind={ex.symbol} /><Choice options={ex.options} correct={ex.correct} /></>}
      {ex.type === 'error' && <><p className="mb-2"><RichText text={ex.statement} /></p><ol className="space-y-2">{ex.steps.map((s, i) => { const done = !!grade; const st = done ? (reveal && i === ex.wrongIndex ? 'border-bad bg-bad/10' : ans === i && !reveal ? 'border-bad bg-bad/10' : 'border-line') : ans === i ? 'border-accent bg-accentSoft' : 'border-line hover:border-mute';
        return <li key={i}><button disabled={disabled} onClick={() => setAns(i)} aria-pressed={ans === i} className={`flex w-full items-start gap-3 rounded-md border px-3 py-2 text-left ${st}`}><span className="font-mono text-mute">{i + 1}.</span><span><RichText text={s} /></span></button></li>; })}</ol><p className="mt-2 text-sm text-mute">Pulsa el paso que contiene el error.</p></>}
      {grade && (
        <div className={`mt-4 rounded-md border px-4 py-3 ${grade.ok ? 'border-ok/50 bg-ok/10' : 'border-bad/50 bg-bad/10'}`} role="status">
          <p className="font-semibold">{grade.ok ? '¡Correcto!' : grade.frac > 0 ? `Parcialmente correcto (${Math.round(grade.frac * 100)} %)` : 'No es correcto.'}</p>
          {grade.notes.map((n, i) => <p key={i} className="mt-1 text-sm"><RichText text={n.text} /></p>)}
          {reveal && grade.explanation.map((e, i) => <p key={i} className="mt-1 text-sm"><RichText text={e} /></p>)}
        </div>)}
      {showSolution && grade?.solution && (
        <div className="mt-3 rounded-md border border-line bg-panel2 px-4 py-3"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-mute">Resolución paso a paso</p>
          {grade.solution.map((s, i) => <div key={i} className="mb-1"><p className="text-sm"><RichText text={s.text} /></p>{s.tex && <Tex tex={s.tex} block />}</div>)}</div>)}
    </div>
  );
}
