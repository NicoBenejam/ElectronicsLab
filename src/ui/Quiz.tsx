import { useState } from 'react';
import { Quiz as QuizT } from '../content/types';
import { RichText } from './Math';

export function Quiz({ quiz, onAnswer, locked = false }: { quiz: QuizT; onAnswer?: (ok: boolean) => void; locked?: boolean }) {
  const [sel, setSel] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(false);
  const ok = sel === quiz.correct;
  const check = () => { if (sel === null) return; setDone(true); onAnswer?.(sel === quiz.correct); };
  return (
    <div className="space-y-3">
      <p className="font-medium"><RichText text={quiz.question} /></p>
      <div role="radiogroup" className="grid gap-2">
        {quiz.options.map((o, i) => {
          const state = done ? (i === quiz.correct ? 'border-ok bg-ok/10' : i === sel ? 'border-bad bg-bad/10' : 'border-line opacity-60') : sel === i ? 'border-accent bg-accentSoft' : 'border-line hover:border-mute';
          return (
            <button key={i} role="radio" aria-checked={sel === i} disabled={done || locked} onClick={() => setSel(i)}
              className={`text-left rounded-md border px-3 py-2 transition-colors ${state}`}><RichText text={o} /></button>
          );
        })}
      </div>
      {!done && (
        <div className="flex items-center gap-2">
          <button onClick={check} disabled={sel === null} className="rounded-md bg-accent px-4 py-1.5 font-medium text-[#06101f] disabled:opacity-40">Comprobar</button>
          {quiz.hint && !hint && <button onClick={() => setHint(true)} className="rounded-md border border-line px-3 py-1.5 text-mute hover:text-ink">Ver pista</button>}
        </div>
      )}
      {hint && !done && <p className="rounded-md border border-line bg-panel2 px-3 py-2 text-mute"><b className="text-ink">Pista: </b><RichText text={quiz.hint!} /></p>}
      {done && (
        <div className={`rounded-md border px-3 py-2 ${ok ? 'border-ok/50 bg-ok/10' : 'border-bad/50 bg-bad/10'}`}>
          <b>{ok ? 'Correcto.' : 'No es correcto.'}</b> <RichText text={quiz.explanation} />
        </div>
      )}
    </div>
  );
}
