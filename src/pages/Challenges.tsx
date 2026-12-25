import { CHALLENGES, taskById } from '../lab/tasks';
import { useProgress, progress } from '../store/progress';
import { H1, Panel } from '../ui/Bits';
import { Lab } from './Lab';

const TOPIC: Record<string, number> = { r10ma: 1, 'diodo-on': 7, 'led-ok': 7, divisor: 1, 'rc-tau': 4, 'rl-tau': 5, 'bjt-activa': 8, 'bjt-sat': 8, 'zener-reg': 7, 'res-1k': 6, 'rect-filtro': 7 };
const RANK = [[0, 'Aprendiz'], [200, 'Técnico'], [500, 'Ingeniero junior'], [900, 'Ingeniero'], [1300, 'Maestro del laboratorio']] as const;
export function Challenges({ id }: { id?: string }) {
  const s = useProgress(); const done = (c: string) => !!s.challenges[c];
  const unlocked = (i: number) => i === 0 || done(CHALLENGES[i - 1]);
  const total = Object.values(s.challenges).reduce((a, c) => a + c.score, 0); const rank = [...RANK].reverse().find(([p]) => total >= p)![1]; const next = RANK.find(([p]) => p > total);
  const idx = id ? CHALLENGES.indexOf(id) : -1;
  if (id && idx >= 0 && unlocked(idx)) { const t = taskById(id)!;
    return <Lab task={t} extra={<a href="#/retos" className="rounded-md border border-line px-3 py-1 text-center text-sm text-mute hover:text-ink">← Retos</a>}
      onChecked={(r, n) => { if (n === 1 || r.passed) progress.recordAttempt({ id: `ch:${id}`, kind: 'challenge', topic: TOPIC[id], ok: r.passed, tag: r.passed ? undefined : t.title }); if (r.passed) progress.completeChallenge(id, r.score, t.title); }} />; }
  return (
    <div className="mx-auto max-w-5xl">
      <H1 sub="Construye el circuito que cumple las condiciones. Se comprueba con el simulador y se desbloquea el siguiente reto.">Retos</H1>
      <Panel className="mb-4 flex flex-wrap items-center gap-6 p-5"><div><p className="text-xs text-mute">Puntuación</p><p className="font-mono text-3xl">{total}</p></div><div><p className="text-xs text-mute">Rango</p><p className="text-lg font-semibold">{rank}</p></div>
        <p className="text-sm text-mute">{next ? `Faltan ${next[0] - total} puntos para «${next[1]}».` : 'Has alcanzado el rango máximo.'} Usar pocos componentes da un bono de +25 puntos.</p></Panel>
      <div className="grid gap-3 md:grid-cols-2">{CHALLENGES.map((c, i) => { const t = taskById(c)!, ok = done(c), open = unlocked(i);
        return (<a key={c} href={open ? `#/retos/${c}` : undefined} aria-disabled={!open} className={`block rounded-lg border p-4 ${open ? 'border-line bg-panel hover:border-accent' : 'cursor-not-allowed border-line/60 bg-panel/50 opacity-60'}`}>
          <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-xs text-accent">RETO {i + 1} · TEMA {TOPIC[c]}</p><h2 className="font-semibold">{t.title}</h2></div><span className="whitespace-nowrap font-mono text-sm">{ok ? <span className="text-ok">✓ {s.challenges[c].score}</span> : open ? <span className="text-mute">{t.points} pts</span> : <span title="Supera el reto anterior">🔒</span>}</span></div>
          <p className="mt-1 text-sm text-mute">{open ? t.conditions.join(' · ') : 'Supera el reto anterior para desbloquearlo.'}</p></a>); })}</div>
    </div>
  );
}
