import { useEffect, useMemo, useRef, useState } from 'react';
import { BANK } from '../exercises/bank';
import { LEVELS, Exercise } from '../exercises/types';
import { makeQ, grade, emptyAns, answered, Ans, QInst, Grade } from '../exercises/question';
import { QuestionView } from '../exercises/QuestionView';
import { TOPICS } from '../content/topics';
import { progress } from '../store/progress';
import { H1, Panel, Bar } from '../ui/Bits';

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
interface Cfg { topics: number[]; levels: string[]; count: number; minutes: number; guided: boolean; calcFirst: boolean }
export function buildExam(cfg: Cfg): QInst[] {
  const pool = BANK.filter((e) => e.type !== 'build' && cfg.topics.includes(e.topic) && cfg.levels.includes(e.level));
  const calc = shuffle(pool.filter((e) => e.type === 'numeric')), other = shuffle(pool.filter((e) => e.type !== 'numeric'));
  const nCalc = Math.min(calc.length, cfg.calcFirst ? Math.ceil(cfg.count * 0.6) : Math.ceil(cfg.count * 0.35)); const sel = [...calc.slice(0, nCalc), ...other.slice(0, cfg.count - nCalc)];
  const rest = [...calc.slice(nCalc), ...other.slice(cfg.count - nCalc)]; while (sel.length < cfg.count && rest.length) sel.push(rest.shift()!);
  return shuffle(sel).map((e: Exercise) => makeQ(e));
}
export const examGrade = (qs: QInst[], answers: Ans[]) => { const gs = qs.map((q, i) => (answered(q, answers[i]) ? grade(q, answers[i]) : { frac: 0, ok: false, notes: [{ text: 'Sin responder.' }], explanation: q.ex.type === 'numeric' ? [] : grade(q, null).explanation, solution: q.num?.steps, tag: q.ex.tag } as Grade));
  return { gs, note: (10 * gs.reduce((a, g) => a + g.frac, 0)) / Math.max(1, qs.length) }; };

function Config({ onStart }: { onStart: (c: Cfg) => void }) {
  const [c, setC] = useState<Cfg>({ topics: [1, 2, 3, 4, 5, 6, 7, 8], levels: ['basico', 'intermedio', 'avanzado'], count: 10, minutes: 40, guided: false, calcFirst: true });
  const tog = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const avail = BANK.filter((e) => e.type !== 'build' && c.topics.includes(e.topic) && c.levels.includes(e.level)).length;
  return (
    <div className="mx-auto max-w-3xl"><H1 sub="Genera un examen a tu medida. Se corrige solo y te dice qué temas dominas y cuáles repasar.">Exámenes</H1>
      <Panel className="space-y-5 p-5">
        <fieldset><legend className="mb-2 text-sm font-semibold">Temas</legend><div className="grid gap-1 sm:grid-cols-2">{TOPICS.map((t) => <label key={t.n} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.topics.includes(t.n)} onChange={() => setC({ ...c, topics: tog(c.topics, t.n) })} />Tema {t.n} · {t.title}</label>)}</div>
          <div className="mt-2 flex gap-3 text-xs"><button className="text-accent" onClick={() => setC({ ...c, topics: TOPICS.map((t) => t.n) })}>Todos</button><button className="text-accent" onClick={() => setC({ ...c, topics: [] })}>Ninguno</button></div></fieldset>
        <fieldset><legend className="mb-2 text-sm font-semibold">Dificultad</legend><div className="flex gap-4">{LEVELS.map((l) => <label key={l.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.levels.includes(l.id)} onChange={() => setC({ ...c, levels: tog(c.levels, l.id) })} />{l.label}</label>)}</div></fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Número de preguntas<input type="number" min={3} max={30} value={c.count} onChange={(e) => setC({ ...c, count: Math.max(3, Math.min(30, +e.target.value || 3)) })} className="mt-1 block w-full rounded-md border border-line bg-panel2 px-3 py-2 font-mono font-normal" /></label>
          <label className="text-sm font-semibold">Tiempo límite (minutos, 0 = sin límite)<input type="number" min={0} max={240} value={c.minutes} onChange={(e) => setC({ ...c, minutes: Math.max(0, +e.target.value || 0) })} className="mt-1 block w-full rounded-md border border-line bg-panel2 px-3 py-2 font-mono font-normal" /></label></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={c.calcFirst} onChange={() => setC({ ...c, calcFirst: !c.calcFirst })} /><span><b>Estilo examen de universidad:</b> más problemas de cálculo con esquema de circuito y menos preguntas teóricas.</span></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={!c.guided} onChange={() => setC({ ...c, guided: !c.guided })} /><span><b>Modo examen real:</b> sin pistas ni explicaciones hasta terminar. Si lo desmarcas podrás ver pistas durante la prueba.</span></label>
        <div className="flex items-center gap-4"><button disabled={!avail} onClick={() => onStart({ ...c, count: Math.min(c.count, avail) })} className="rounded-md bg-accent px-5 py-2.5 font-semibold text-[#06101f] disabled:opacity-40">Empezar examen</button><span className="text-sm text-mute">{avail ? `${avail} preguntas disponibles con estos filtros.` : 'No hay preguntas con esta selección.'}</span></div>
      </Panel></div>
  );
}
const fmtT = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function Sit({ cfg, onDone }: { cfg: Cfg; onDone: (qs: QInst[], a: Ans[], secs: number) => void }) {
  const qs = useMemo(() => buildExam(cfg), []); const [ans, setAns] = useState<Ans[]>(() => qs.map(emptyAns)); const t0 = useRef(Date.now()); const [left, setLeft] = useState(cfg.minutes * 60); const [hints, setHints] = useState<Record<number, boolean>>({});
  const finish = () => onDone(qs, ans, Math.round((Date.now() - t0.current) / 1000));
  useEffect(() => { if (!cfg.minutes) return; const id = setInterval(() => setLeft((l) => l - 1), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (cfg.minutes && left <= 0) finish(); }, [left]);
  const nAns = qs.filter((q, i) => answered(q, ans[i])).length;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-0 z-10 -mx-2 mb-4 flex items-center gap-4 rounded-lg border border-line bg-panel/95 px-4 py-2 backdrop-blur"><span className="font-semibold">Examen</span><span className="text-sm text-mute">{nAns}/{qs.length} respondidas</span><div className="flex-1"><Bar value={nAns / qs.length} /></div>
        {cfg.minutes > 0 && <span className={`font-mono text-lg ${left < 120 ? 'text-bad' : ''}`} role="timer">{fmtT(Math.max(0, left))}</span>}
        <button onClick={() => (nAns === qs.length || confirm(`Te quedan ${qs.length - nAns} sin responder. ¿Entregar ya?`)) && finish()} className="rounded-md bg-accent px-4 py-1.5 font-semibold text-[#06101f]">Entregar</button></div>
      <div className="space-y-4">{qs.map((q, i) => (<Panel key={i} className="p-5"><p className="mb-2 font-mono text-xs text-accent">PREGUNTA {i + 1} · TEMA {q.ex.topic}</p>
        <QuestionView q={q} ans={ans[i]} setAns={(a) => setAns(ans.map((x, j) => (j === i ? a : x)))} />
        {cfg.guided && q.num && (hints[i] ? <p className="mt-3 rounded-md bg-panel2 px-3 py-2 text-sm text-mute"><b className="text-ink">Pista: </b>{q.num.hint.replace(/\$/g, '')}</p> : <button className="mt-3 text-sm text-accent" onClick={() => setHints({ ...hints, [i]: true })}>Ver pista</button>)}</Panel>))}</div>
    </div>
  );
}
function Results({ qs, ans, secs, onAgain }: { qs: QInst[]; ans: Ans[]; secs: number; onAgain: () => void }) {
  const { gs, note } = useMemo(() => examGrade(qs, ans), []); const saved = useRef(false);
  const by: Record<number, [number, number]> = {}; qs.forEach((q, i) => { const b = (by[q.ex.topic] ??= [0, 0]); b[0] += gs[i].frac; b[1] += 1; });
  useEffect(() => { if (saved.current) return; saved.current = true; qs.forEach((q, i) => progress.recordAttempt({ id: `exam:${q.ex.id}`, kind: 'exam', topic: q.ex.topic, ok: gs[i].frac === 1, tag: gs[i].frac === 1 ? undefined : gs[i].tag }));
    progress.recordExam({ ts: Date.now(), grade: note, topics: Object.keys(by).map(Number), correct: gs.filter((g) => g.frac === 1).length, total: qs.length, byTopic: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, [Math.round(v[0] * 100) / 100, v[1]]])) as never }); }, []);
  const weak = Object.entries(by).filter(([, v]) => v[0] / v[1] < 0.6).map(([k]) => +k), strong = Object.entries(by).filter(([, v]) => v[0] / v[1] >= 0.8).map(([k]) => +k);
  const right = gs.filter((g) => g.frac === 1).length;
  return (
    <div className="mx-auto max-w-3xl space-y-4"><H1>Resultado del examen</H1>
      <Panel className="flex flex-wrap items-center gap-8 p-6"><div><p className="text-xs text-mute">Nota</p><p className={`font-mono text-5xl ${note >= 5 ? 'text-ok' : 'text-bad'}`}>{note.toFixed(1)}<span className="text-xl text-mute">/10</span></p></div>
        <div className="text-sm"><p>✓ Correctas: <b>{right}</b></p><p>✗ Falladas o incompletas: <b>{qs.length - right}</b></p><p className="text-mute">Tiempo: {fmtT(secs)}</p></div></Panel>
      <Panel className="p-5"><h2 className="mb-3 font-semibold">Por temas</h2><div className="space-y-2">{Object.entries(by).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => { const p = v[0] / v[1]; return (
        <div key={k}><div className="flex justify-between text-sm"><span>Tema {k} · {TOPICS[+k - 1].title}</span><span className={`font-mono ${p >= 0.8 ? 'text-ok' : p < 0.6 ? 'text-bad' : 'text-amp'}`}>{Math.round(p * 100)} % · {p >= 0.8 ? 'lo dominas' : p < 0.6 ? 'repasar' : 'casi'}</span></div><Bar value={p} className="mt-1" /></div>); })}</div></Panel>
      <Panel className="p-5"><h2 className="mb-2 font-semibold">Recomendaciones</h2>
        {weak.length ? <ul className="space-y-1 text-sm">{weak.map((n) => <li key={n}>Repasa el <b>Tema {n}</b>: <a className="text-accent hover:underline" href={`#/aprender/${TOPICS[n - 1].lessons[0].id}`}>lecciones</a> · <a className="text-accent hover:underline" href={`#/ejercicios/tema-${n}`}>ejercicios del tema</a></li>)}</ul> : <p className="text-sm text-mute">No hay temas flojos en este examen. Sube la dificultad o prueba los retos.</p>}
        {strong.length > 0 && <p className="mt-2 text-sm text-mute">Dominas: {strong.map((n) => `Tema ${n}`).join(', ')}.</p>}</Panel>
      <h2 className="pt-2 font-semibold">Corrección pregunta a pregunta</h2>
      {qs.map((q, i) => (<Panel key={i} className="p-5"><p className="mb-2 font-mono text-xs text-accent">PREGUNTA {i + 1} · TEMA {q.ex.topic} · <span className={gs[i].frac === 1 ? 'text-ok' : 'text-bad'}>{gs[i].frac === 1 ? 'correcta' : gs[i].frac > 0 ? 'parcial' : 'incorrecta'}</span></p>
        <QuestionView q={q} ans={ans[i]} setAns={() => {}} disabled grade={gs[i]} reveal showSolution={gs[i].frac < 1} /></Panel>))}
      <button onClick={onAgain} className="rounded-md bg-accent px-5 py-2.5 font-semibold text-[#06101f]">Hacer otro examen</button>
    </div>
  );
}
export function Exams() {
  const [cfg, setCfg] = useState<Cfg | null>(null); const [res, setRes] = useState<{ qs: QInst[]; ans: Ans[]; secs: number } | null>(null);
  if (res) return <Results {...res} onAgain={() => { setRes(null); setCfg(null); }} />;
  if (cfg) return <Sit cfg={cfg} onDone={(qs, ans, secs) => setRes({ qs, ans, secs })} />;
  return <Config onStart={setCfg} />;
}
